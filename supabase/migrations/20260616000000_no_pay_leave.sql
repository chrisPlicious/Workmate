-- Migration: no_pay_leave
-- Adds requires_credits column to leave_types and inserts No Pay Leave (NPL).
-- NPL: no balance needed, any date (past/present/future), available to all employees.
-- Rewrites endorse_leave_request, submit_leave_request_for_employee, and
-- approve_leave_request to skip balance logic when requires_credits = false.

-- ─── Schema ───────────────────────────────────────────────────────────────────

ALTER TABLE public.leave_types
  ADD COLUMN IF NOT EXISTS requires_credits boolean NOT NULL DEFAULT true;

-- ─── Seed: No Pay Leave ───────────────────────────────────────────────────────

INSERT INTO public.leave_types (
  name, max_hours_per_year, is_paid, allows_half_day,
  requires_attachment, is_active, date_direction, min_advance_days, requires_credits
)
SELECT 'No Pay Leave', 0, false, true, false, true, 'any', 0, false
WHERE NOT EXISTS (SELECT 1 FROM public.leave_types WHERE name = 'No Pay Leave');

-- ─── endorse_leave_request ────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.endorse_leave_request(
  p_request_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id          uuid := auth.uid();
  v_user_role        text;
  v_req              record;
  v_balance_id       uuid;
  v_entitled         numeric;
  v_used             numeric;
  v_pending          numeric;
  v_first_status     text;
  v_requires_credits boolean;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT * INTO v_req FROM public.leave_requests
  WHERE id = p_request_id
    AND user_id = v_user_id
    AND status = 'draft'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Request not found, not yours, or not in draft status';
  END IF;

  SELECT requires_credits INTO v_requires_credits
  FROM public.leave_types WHERE id = v_req.leave_type_id;

  -- Overlap check (exclude this draft)
  IF EXISTS (
    SELECT 1 FROM public.leave_requests lr
    WHERE lr.user_id = v_user_id
      AND lr.id <> p_request_id
      AND lr.status IN ('pending_checker1', 'pending_checker2', 'pending_approver', 'approved')
      AND lr.start_date <= v_req.end_date
      AND lr.end_date >= v_req.start_date
  ) THEN
    RAISE EXCEPTION 'Overlapping leave request exists for the selected dates';
  END IF;

  -- Balance check (skip for credit-free leave types like No Pay Leave)
  IF v_requires_credits THEN
    SELECT id, entitled_hours, used_hours, pending_hours
    INTO v_balance_id, v_entitled, v_used, v_pending
    FROM public.leave_balances
    WHERE user_id = v_user_id
      AND leave_type_id = v_req.leave_type_id
      AND year = EXTRACT(YEAR FROM v_req.start_date)
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'No leave balance found for this leave type and year';
    END IF;

    IF (v_used + v_pending + v_req.hours_requested) > v_entitled THEN
      RAISE EXCEPTION 'Insufficient leave balance. Available: % hours', (v_entitled - v_used - v_pending);
    END IF;
  END IF;

  v_user_role := public.current_user_role();

  IF v_user_role IN ('hr_admin', 'super_admin') THEN
    v_first_status := 'pending_approver';
  ELSIF v_user_role = 'ceo' THEN
    v_first_status := 'approved';
  ELSE
    v_first_status := 'pending_checker1';
  END IF;

  UPDATE public.leave_requests
  SET status = v_first_status
  WHERE id = p_request_id;

  -- Hold/finalize balance (skip for credit-free leave types)
  IF v_requires_credits THEN
    IF v_first_status = 'approved' THEN
      UPDATE public.leave_balances
      SET used_hours = used_hours + v_req.hours_requested
      WHERE id = v_balance_id;
    ELSE
      UPDATE public.leave_balances
      SET pending_hours = pending_hours + v_req.hours_requested
      WHERE id = v_balance_id;
    END IF;
  END IF;

  PERFORM public.write_audit(
    'leave.endorse',
    'leave_requests',
    p_request_id,
    jsonb_build_object('status', 'draft'),
    jsonb_build_object('status', v_first_status, 'endorsed_by', v_user_id)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.endorse_leave_request TO authenticated;

-- ─── submit_leave_request_for_employee ────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.submit_leave_request_for_employee(
  p_target_user_id uuid,
  p_leave_type_id  uuid,
  p_start_date     date,
  p_end_date       date,
  p_start_time     time,
  p_end_time       time,
  p_reason         text    DEFAULT NULL,
  p_attachment_url text    DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_id        uuid := auth.uid();
  v_caller_role      text;
  v_year             integer := EXTRACT(YEAR FROM p_start_date);
  v_hours            numeric;
  v_balance_id       uuid;
  v_entitled         numeric;
  v_used             numeric;
  v_pending          numeric;
  v_request_id       uuid;
  v_manager_id       uuid;
  v_first_status     text;
  v_direction        text;
  v_min_advance      integer;
  v_requires_credits boolean;
BEGIN
  v_caller_role := public.current_user_role();
  IF v_caller_role NOT IN ('hr_admin', 'super_admin') THEN
    RAISE EXCEPTION 'Only HR admins can file leave on behalf of employees';
  END IF;

  SELECT date_direction, min_advance_days, requires_credits
    INTO v_direction, v_min_advance, v_requires_credits
  FROM public.leave_types
  WHERE id = p_leave_type_id AND is_active = TRUE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Leave type not found or inactive';
  END IF;

  IF v_direction = 'past' AND p_start_date > current_date THEN
    RAISE EXCEPTION 'This leave type can only be filed for past or today dates';
  END IF;

  IF v_direction = 'future' AND p_start_date < (current_date + v_min_advance) THEN
    IF v_min_advance > 0 THEN
      RAISE EXCEPTION 'This leave type requires at least % day(s) advance notice', v_min_advance;
    ELSE
      RAISE EXCEPTION 'This leave type can only be filed for today or future dates';
    END IF;
  END IF;

  v_hours := public.calculate_leave_hours(p_start_date, p_end_date, p_start_time, p_end_time);
  IF v_hours = 0 THEN
    RAISE EXCEPTION 'No working hours in selected date range';
  END IF;

  -- Overlap check (against active requests)
  IF EXISTS (
    SELECT 1 FROM public.leave_requests lr
    WHERE lr.user_id = p_target_user_id
      AND lr.status IN ('pending_checker1', 'pending_checker2', 'pending_approver', 'approved')
      AND lr.start_date <= p_end_date
      AND lr.end_date >= p_start_date
  ) THEN
    RAISE EXCEPTION 'Employee already has an active leave request overlapping this date range';
  END IF;

  -- Balance check and hold (skip for credit-free leave types like No Pay Leave)
  IF v_requires_credits THEN
    SELECT id, entitled_hours, used_hours, pending_hours
    INTO v_balance_id, v_entitled, v_used, v_pending
    FROM public.leave_balances
    WHERE user_id = p_target_user_id
      AND leave_type_id = p_leave_type_id
      AND year = v_year
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'No leave balance record found for this employee and leave type';
    END IF;

    IF (v_used + v_pending + v_hours) > v_entitled THEN
      RAISE EXCEPTION 'Insufficient leave balance. Available: % hours', (v_entitled - v_used - v_pending);
    END IF;
  END IF;

  SELECT manager_id INTO v_manager_id
  FROM public.users
  WHERE id = p_target_user_id;

  IF v_manager_id IS NOT NULL THEN
    v_first_status := 'pending_checker2';
  ELSE
    v_first_status := 'pending_approver';
  END IF;

  INSERT INTO public.leave_requests (
    user_id, leave_type_id, start_date, end_date,
    start_time, end_time,
    hours_requested, is_half_day, reason, attachment_url,
    status,
    checker1_by, checker1_at, checker1_comment
  )
  VALUES (
    p_target_user_id, p_leave_type_id, p_start_date, p_end_date,
    p_start_time, p_end_time,
    v_hours, FALSE, p_reason, p_attachment_url,
    v_first_status,
    v_caller_id, now(), 'Filed by HR'
  )
  RETURNING id INTO v_request_id;

  -- Hold balance immediately (skip for credit-free leave types)
  IF v_requires_credits THEN
    UPDATE public.leave_balances
    SET pending_hours = pending_hours + v_hours
    WHERE id = v_balance_id;
  END IF;

  PERFORM public.write_audit(
    'leave.submit_for_employee',
    'leave_requests',
    v_request_id,
    NULL,
    jsonb_build_object(
      'target_user_id', p_target_user_id,
      'filed_by', v_caller_id,
      'leave_type_id', p_leave_type_id,
      'start_date', p_start_date,
      'end_date', p_end_date,
      'hours_requested', v_hours,
      'auto_checker1', true
    )
  );

  RETURN v_request_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_leave_request_for_employee(uuid, uuid, date, date, time, time, text, text) TO authenticated;

-- ─── approve_leave_request ────────────────────────────────────────────────────
-- At final approver stage: skips balance re-check and pending→used move
-- for leave types with requires_credits = false.

CREATE OR REPLACE FUNCTION public.approve_leave_request(
  p_request_id uuid,
  p_comment    text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id         uuid := auth.uid();
  v_actor_role       text;
  v_req              record;
  v_bal              record;
  v_filer_role       text;
  v_filer_mgr        uuid;
  v_next_status      text;
  v_requires_credits boolean;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  v_actor_role := public.current_user_role();

  SELECT * INTO v_req FROM public.leave_requests
  WHERE id = p_request_id
    AND status IN ('pending_checker1', 'pending_checker2', 'pending_approver')
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Request not found or not in a pending stage';
  END IF;

  SELECT requires_credits INTO v_requires_credits
  FROM public.leave_types WHERE id = v_req.leave_type_id;

  SELECT role, manager_id INTO v_filer_role, v_filer_mgr
  FROM public.users WHERE id = v_req.user_id;

  IF v_req.status = 'pending_checker1' THEN
    IF v_actor_role NOT IN ('hr_admin', 'super_admin') THEN
      RAISE EXCEPTION 'Only HR admins can approve at the Checker 1 stage';
    END IF;

    UPDATE public.leave_requests
    SET checker1_by      = v_actor_id,
        checker1_at      = now(),
        checker1_comment = p_comment
    WHERE id = p_request_id;

    IF v_filer_role = 'manager' THEN
      v_next_status := 'pending_approver';
    ELSIF v_filer_mgr IS NOT NULL THEN
      v_next_status := 'pending_checker2';
    ELSE
      v_next_status := 'pending_approver';
    END IF;

    UPDATE public.leave_requests SET status = v_next_status WHERE id = p_request_id;

    PERFORM public.write_audit(
      'leave.checker1_approve', 'leave_requests', p_request_id,
      jsonb_build_object('status', 'pending_checker1'),
      jsonb_build_object('status', v_next_status, 'checker1_by', v_actor_id)
    );

  ELSIF v_req.status = 'pending_checker2' THEN
    IF v_actor_role <> 'super_admin' AND v_actor_id <> v_filer_mgr THEN
      RAISE EXCEPTION 'Only the direct manager can approve at the Checker 2 stage';
    END IF;

    UPDATE public.leave_requests
    SET checker2_by      = v_actor_id,
        checker2_at      = now(),
        checker2_comment = p_comment,
        status           = 'pending_approver'
    WHERE id = p_request_id;

    PERFORM public.write_audit(
      'leave.checker2_approve', 'leave_requests', p_request_id,
      jsonb_build_object('status', 'pending_checker2'),
      jsonb_build_object('status', 'pending_approver', 'checker2_by', v_actor_id)
    );

  ELSIF v_req.status = 'pending_approver' THEN
    IF v_actor_role NOT IN ('ceo', 'super_admin') THEN
      RAISE EXCEPTION 'Only the CEO can approve at the final Approver stage';
    END IF;

    -- Re-check and move balance (skip for credit-free leave types)
    IF v_requires_credits THEN
      SELECT * INTO v_bal FROM public.leave_balances
      WHERE user_id = v_req.user_id
        AND leave_type_id = v_req.leave_type_id
        AND year = EXTRACT(YEAR FROM v_req.start_date)
      FOR UPDATE;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'Leave balance record not found';
      END IF;

      IF (v_bal.used_hours + v_req.hours_requested) > v_bal.entitled_hours THEN
        RAISE EXCEPTION 'Insufficient balance after re-check. Approval rejected.';
      END IF;
    END IF;

    UPDATE public.leave_requests
    SET status           = 'approved',
        reviewed_by      = v_actor_id,
        reviewed_at      = now(),
        reviewer_comment = p_comment
    WHERE id = p_request_id;

    IF v_requires_credits THEN
      UPDATE public.leave_balances
      SET used_hours    = used_hours + v_req.hours_requested,
          pending_hours = pending_hours - v_req.hours_requested
      WHERE id = v_bal.id;
    END IF;

    PERFORM public.write_audit(
      'leave.approve', 'leave_requests', p_request_id,
      jsonb_build_object('status', 'pending_approver'),
      jsonb_build_object('status', 'approved', 'reviewed_by', v_actor_id)
    );
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.approve_leave_request TO authenticated;
