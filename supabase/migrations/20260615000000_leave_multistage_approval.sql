-- Multi-stage leave approval chain
-- Risk: 🟡 Medium (rewrites RPCs, new columns, new status values)
-- Must be applied after all Phase 3, Phase 5 migrations.

-- ─────────────────────────────────────────
-- 1. Add ceo role to the enum
--    ALTER TYPE … ADD VALUE cannot run inside a transaction block that also
--    uses the new value, so this is the first standalone statement.
-- ─────────────────────────────────────────
ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'ceo';

-- ─────────────────────────────────────────
-- 2. Schema changes on leave_requests
-- ─────────────────────────────────────────

-- Drop the old 4-value status constraint and add the new 7-value one.
ALTER TABLE public.leave_requests
  DROP CONSTRAINT IF EXISTS leave_requests_status_check;

-- Data migration: remap any legacy 'pending' rows to the first chain stage.
-- These already have their pending_hours reserved under the old model, which
-- matches the pending_checker1 stage, so balances remain consistent.
UPDATE public.leave_requests
  SET status = 'pending_checker1'
  WHERE status = 'pending';

ALTER TABLE public.leave_requests
  ADD CONSTRAINT leave_requests_status_check
    CHECK (status IN (
      'draft',
      'pending_checker1',
      'pending_checker2',
      'pending_approver',
      'approved',
      'rejected',
      'cancelled'
    ));

-- Change the default status to 'draft'
ALTER TABLE public.leave_requests
  ALTER COLUMN status SET DEFAULT 'draft';

-- Checker 1 columns (HR)
ALTER TABLE public.leave_requests
  ADD COLUMN IF NOT EXISTS checker1_by      uuid REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS checker1_at      timestamptz,
  ADD COLUMN IF NOT EXISTS checker1_comment text;

-- Checker 2 columns (direct manager)
ALTER TABLE public.leave_requests
  ADD COLUMN IF NOT EXISTS checker2_by      uuid REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS checker2_at      timestamptz,
  ADD COLUMN IF NOT EXISTS checker2_comment text;

-- ─────────────────────────────────────────
-- 3. Rewrite submit_leave_request → creates a draft only
--    Balance check + overlap check moved to endorse_leave_request.
-- ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.submit_leave_request(
  p_leave_type_id  uuid,
  p_start_date     date,
  p_end_date       date,
  p_is_half_day    boolean DEFAULT false,
  p_reason         text    DEFAULT NULL,
  p_attachment_url text    DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id    uuid := auth.uid();
  v_hours      numeric;
  v_request_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  v_hours := public.calculate_leave_hours(p_start_date, p_end_date, p_is_half_day);
  IF v_hours = 0 THEN
    RAISE EXCEPTION 'No working hours in selected date range';
  END IF;

  -- Insert as draft (no balance hold yet)
  INSERT INTO public.leave_requests (
    user_id, leave_type_id, start_date, end_date,
    hours_requested, is_half_day, reason, attachment_url,
    status
  )
  VALUES (
    v_user_id, p_leave_type_id, p_start_date, p_end_date,
    v_hours, p_is_half_day, p_reason, p_attachment_url,
    'draft'
  )
  RETURNING id INTO v_request_id;

  PERFORM public.write_audit(
    'leave.save_draft',
    'leave_requests',
    v_request_id,
    NULL,
    jsonb_build_object(
      'leave_type_id', p_leave_type_id,
      'start_date', p_start_date,
      'end_date', p_end_date,
      'hours_requested', v_hours
    )
  );

  RETURN v_request_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_leave_request TO authenticated;

-- ─────────────────────────────────────────
-- 4. Rewrite submit_leave_request_for_employee
--    HR filing on behalf of employee: auto-endorses past Checker 1
--    (HR is Checker 1, so their own stage is auto-completed).
--    Sets status to pending_checker2 if employee has a manager_id,
--    else pending_approver.
-- ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.submit_leave_request_for_employee(
  p_target_user_id uuid,
  p_leave_type_id  uuid,
  p_start_date     date,
  p_end_date       date,
  p_is_half_day    boolean DEFAULT false,
  p_reason         text    DEFAULT NULL,
  p_attachment_url text    DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_id   uuid := auth.uid();
  v_caller_role text;
  v_year        integer := EXTRACT(YEAR FROM p_start_date);
  v_hours       numeric;
  v_balance_id  uuid;
  v_entitled    numeric;
  v_used        numeric;
  v_pending     numeric;
  v_request_id  uuid;
  v_manager_id  uuid;
  v_first_status text;
BEGIN
  v_caller_role := public.current_user_role();
  IF v_caller_role NOT IN ('hr_admin', 'super_admin') THEN
    RAISE EXCEPTION 'Only HR admins can file leave on behalf of employees';
  END IF;

  v_hours := public.calculate_leave_hours(p_start_date, p_end_date, p_is_half_day);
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

  -- Lock and validate balance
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

  -- Determine which manager to route to
  SELECT manager_id INTO v_manager_id
  FROM public.users
  WHERE id = p_target_user_id;

  -- HR auto-completes Checker 1; route to Checker 2 if employee has a manager, else to Approver
  IF v_manager_id IS NOT NULL THEN
    v_first_status := 'pending_checker2';
  ELSE
    v_first_status := 'pending_approver';
  END IF;

  INSERT INTO public.leave_requests (
    user_id, leave_type_id, start_date, end_date,
    hours_requested, is_half_day, reason, attachment_url,
    status,
    checker1_by, checker1_at, checker1_comment
  )
  VALUES (
    p_target_user_id, p_leave_type_id, p_start_date, p_end_date,
    v_hours, p_is_half_day, p_reason, p_attachment_url,
    v_first_status,
    v_caller_id, now(), 'Filed by HR'
  )
  RETURNING id INTO v_request_id;

  -- Hold balance immediately (HR-filed requests are already endorsed)
  UPDATE public.leave_balances
  SET pending_hours = pending_hours + v_hours
  WHERE id = v_balance_id;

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

GRANT EXECUTE ON FUNCTION public.submit_leave_request_for_employee TO authenticated;

-- ─────────────────────────────────────────
-- 5. New endorse_leave_request
--    Owner endorses their own draft:
--      - Validates overlap + balance + holds pending_hours
--      - Advances to first stage based on filer's role
-- ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.endorse_leave_request(
  p_request_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id     uuid := auth.uid();
  v_user_role   text;
  v_manager_id  uuid;
  v_req         record;
  v_balance_id  uuid;
  v_entitled    numeric;
  v_used        numeric;
  v_pending     numeric;
  v_first_status text;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Fetch the draft (owner only)
  SELECT * INTO v_req FROM public.leave_requests
  WHERE id = p_request_id
    AND user_id = v_user_id
    AND status = 'draft'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Request not found, not yours, or not in draft status';
  END IF;

  -- Overlap check (against active requests, excluding this draft)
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

  -- Lock and validate balance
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

  -- Determine first status based on filer's role
  v_user_role := public.current_user_role();

  IF v_user_role IN ('hr_admin', 'super_admin') THEN
    -- HR/super_admin own leave: skip both checkers → go straight to CEO
    v_first_status := 'pending_approver';
  ELSIF v_user_role = 'ceo' THEN
    -- CEO own leave: auto-approved on endorse (per plan assumption)
    v_first_status := 'approved';
  ELSE
    -- employee or manager → always starts at Checker 1 (HR)
    v_first_status := 'pending_checker1';
  END IF;

  UPDATE public.leave_requests
  SET status = v_first_status
  WHERE id = p_request_id;

  -- Hold balance (unless auto-approved)
  IF v_first_status = 'approved' THEN
    -- Move directly to used
    UPDATE public.leave_balances
    SET used_hours = used_hours + v_req.hours_requested
    WHERE id = v_balance_id;
  ELSE
    UPDATE public.leave_balances
    SET pending_hours = pending_hours + v_req.hours_requested
    WHERE id = v_balance_id;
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

-- ─────────────────────────────────────────
-- 6. Rewrite approve_leave_request (stage-aware)
-- ─────────────────────────────────────────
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
  v_actor_id    uuid := auth.uid();
  v_actor_role  text;
  v_req         record;
  v_bal         record;
  v_filer_role  text;
  v_filer_mgr   uuid;
  v_next_status text;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  v_actor_role := public.current_user_role();

  -- Fetch and lock the request (any pending_* stage)
  SELECT * INTO v_req FROM public.leave_requests
  WHERE id = p_request_id
    AND status IN ('pending_checker1', 'pending_checker2', 'pending_approver')
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Request not found or not in a pending stage';
  END IF;

  -- Look up filer's role and manager
  SELECT role, manager_id INTO v_filer_role, v_filer_mgr
  FROM public.users
  WHERE id = v_req.user_id;

  -- ── Stage-specific authorization and advancement ──────────────────────

  IF v_req.status = 'pending_checker1' THEN
    -- Only hr_admin or super_admin may act at this stage
    IF v_actor_role NOT IN ('hr_admin', 'super_admin') THEN
      RAISE EXCEPTION 'Only HR admins can approve at the Checker 1 stage';
    END IF;

    -- Record Checker 1
    UPDATE public.leave_requests
    SET checker1_by      = v_actor_id,
        checker1_at      = now(),
        checker1_comment = p_comment
    WHERE id = p_request_id;

    -- Determine next stage based on filer's role
    IF v_filer_role = 'manager' THEN
      -- Skip Checker 2 for managers
      v_next_status := 'pending_approver';
    ELSIF v_filer_mgr IS NOT NULL THEN
      v_next_status := 'pending_checker2';
    ELSE
      -- No manager assigned → skip to CEO
      v_next_status := 'pending_approver';
    END IF;

    UPDATE public.leave_requests
    SET status = v_next_status
    WHERE id = p_request_id;

    PERFORM public.write_audit(
      'leave.checker1_approve',
      'leave_requests',
      p_request_id,
      jsonb_build_object('status', 'pending_checker1'),
      jsonb_build_object('status', v_next_status, 'checker1_by', v_actor_id)
    );

  ELSIF v_req.status = 'pending_checker2' THEN
    -- Only the filer's direct manager (or super_admin) may act here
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
      'leave.checker2_approve',
      'leave_requests',
      p_request_id,
      jsonb_build_object('status', 'pending_checker2'),
      jsonb_build_object('status', 'pending_approver', 'checker2_by', v_actor_id)
    );

  ELSIF v_req.status = 'pending_approver' THEN
    -- Only ceo or super_admin may finalize
    IF v_actor_role NOT IN ('ceo', 'super_admin') THEN
      RAISE EXCEPTION 'Only the CEO can approve at the final Approver stage';
    END IF;

    -- Re-check balance with row lock (concurrency safety)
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

    UPDATE public.leave_requests
    SET status           = 'approved',
        reviewed_by      = v_actor_id,
        reviewed_at      = now(),
        reviewer_comment = p_comment
    WHERE id = p_request_id;

    -- Move hours from pending → used
    UPDATE public.leave_balances
    SET used_hours    = used_hours + v_req.hours_requested,
        pending_hours = pending_hours - v_req.hours_requested
    WHERE id = v_bal.id;

    PERFORM public.write_audit(
      'leave.approve',
      'leave_requests',
      p_request_id,
      jsonb_build_object('status', 'pending_approver'),
      jsonb_build_object('status', 'approved', 'reviewed_by', v_actor_id)
    );

  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.approve_leave_request TO authenticated;

-- ─────────────────────────────────────────
-- 7. Rewrite reject_leave_request (stage-aware)
-- ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.reject_leave_request(
  p_request_id uuid,
  p_comment    text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id   uuid := auth.uid();
  v_actor_role text;
  v_req        record;
  v_filer_mgr  uuid;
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

  -- Authorization per stage
  IF v_req.status = 'pending_checker1' THEN
    IF v_actor_role NOT IN ('hr_admin', 'super_admin') THEN
      RAISE EXCEPTION 'Only HR admins can reject at the Checker 1 stage';
    END IF;
    UPDATE public.leave_requests
    SET checker1_by      = v_actor_id,
        checker1_at      = now(),
        checker1_comment = p_comment
    WHERE id = p_request_id;

  ELSIF v_req.status = 'pending_checker2' THEN
    SELECT manager_id INTO v_filer_mgr FROM public.users WHERE id = v_req.user_id;
    IF v_actor_role <> 'super_admin' AND v_actor_id <> v_filer_mgr THEN
      RAISE EXCEPTION 'Only the direct manager can reject at the Checker 2 stage';
    END IF;
    UPDATE public.leave_requests
    SET checker2_by      = v_actor_id,
        checker2_at      = now(),
        checker2_comment = p_comment
    WHERE id = p_request_id;

  ELSIF v_req.status = 'pending_approver' THEN
    IF v_actor_role NOT IN ('ceo', 'super_admin') THEN
      RAISE EXCEPTION 'Only the CEO can reject at the final Approver stage';
    END IF;
    UPDATE public.leave_requests
    SET reviewed_by      = v_actor_id,
        reviewed_at      = now(),
        reviewer_comment = p_comment
    WHERE id = p_request_id;
  END IF;

  -- Final status update
  UPDATE public.leave_requests
  SET status = 'rejected'
  WHERE id = p_request_id;

  -- Restore pending hours
  UPDATE public.leave_balances
  SET pending_hours = pending_hours - v_req.hours_requested
  WHERE user_id = v_req.user_id
    AND leave_type_id = v_req.leave_type_id
    AND year = EXTRACT(YEAR FROM v_req.start_date);

  PERFORM public.write_audit(
    'leave.reject',
    'leave_requests',
    p_request_id,
    jsonb_build_object('status', v_req.status),
    jsonb_build_object('status', 'rejected', 'rejected_by', v_actor_id)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.reject_leave_request TO authenticated;

-- ─────────────────────────────────────────
-- 8. Rewrite cancel_leave_request
--    Owner can cancel from draft or any pending_* stage.
--    Only restores pending_hours if not a draft.
-- ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.cancel_leave_request(
  p_request_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_req     record;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT * INTO v_req FROM public.leave_requests
  WHERE id = p_request_id
    AND user_id = v_user_id
    AND status IN ('draft', 'pending_checker1', 'pending_checker2', 'pending_approver')
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Request not found, not yours, or cannot be cancelled at this stage';
  END IF;

  UPDATE public.leave_requests
  SET status = 'cancelled'
  WHERE id = p_request_id;

  -- Only restore pending hours if the request had already been endorsed (not a draft)
  IF v_req.status <> 'draft' THEN
    UPDATE public.leave_balances
    SET pending_hours = pending_hours - v_req.hours_requested
    WHERE user_id = v_user_id
      AND leave_type_id = v_req.leave_type_id
      AND year = EXTRACT(YEAR FROM v_req.start_date);
  END IF;

  PERFORM public.write_audit(
    'leave.cancel',
    'leave_requests',
    p_request_id,
    jsonb_build_object('status', v_req.status),
    jsonb_build_object('status', 'cancelled')
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.cancel_leave_request TO authenticated;

-- ─────────────────────────────────────────
-- 9. New get_pending_approvals RPC
--    Returns requests scoped to the caller's actionable stage.
-- ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_pending_approvals()
RETURNS SETOF public.leave_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_id   uuid := auth.uid();
  v_caller_role text;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  v_caller_role := public.current_user_role();

  IF v_caller_role = 'super_admin' THEN
    -- super_admin sees all pending stages
    RETURN QUERY
      SELECT lr.* FROM public.leave_requests lr
      WHERE lr.status IN ('pending_checker1', 'pending_checker2', 'pending_approver')
      ORDER BY lr.created_at ASC;

  ELSIF v_caller_role = 'hr_admin' THEN
    -- Checker 1 stage
    RETURN QUERY
      SELECT lr.* FROM public.leave_requests lr
      WHERE lr.status = 'pending_checker1'
      ORDER BY lr.created_at ASC;

  ELSIF v_caller_role = 'ceo' THEN
    -- Final approver stage
    RETURN QUERY
      SELECT lr.* FROM public.leave_requests lr
      WHERE lr.status = 'pending_approver'
      ORDER BY lr.created_at ASC;

  ELSIF v_caller_role = 'manager' THEN
    -- Checker 2: only requests where this manager is the filer's direct manager
    RETURN QUERY
      SELECT lr.* FROM public.leave_requests lr
      INNER JOIN public.users u ON u.id = lr.user_id
      WHERE lr.status = 'pending_checker2'
        AND u.manager_id = v_caller_id
      ORDER BY lr.created_at ASC;

  ELSE
    -- employee or unknown: no pending approvals
    RETURN;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_pending_approvals TO authenticated;

-- ─────────────────────────────────────────
-- 10. Rewrite notify_on_leave_change trigger
-- ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.notify_on_leave_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_manager_id uuid;
  v_user_name  text;
  v_lt_name    text;
  v_rec        record;
BEGIN
  SELECT name INTO v_lt_name FROM public.leave_types WHERE id = NEW.leave_type_id;
  SELECT full_name INTO v_user_name FROM public.users WHERE id = NEW.user_id;

  -- INSERT: drafts are silent — no notification on save
  IF TG_OP = 'INSERT' THEN
    RETURN NEW;
  END IF;

  -- UPDATE: only act on status changes
  IF TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status THEN

    IF NEW.status = 'pending_checker1' THEN
      -- Fan out to all active hr_admin users
      FOR v_rec IN
        SELECT id FROM public.users
        WHERE role = 'hr_admin' AND is_active = true AND deleted_at IS NULL
      LOOP
        PERFORM public.create_notification(
          v_rec.id,
          'Leave Request for Review',
          v_user_name || ' has submitted a ' || v_lt_name || ' request ('
            || NEW.start_date::text || ' – ' || NEW.end_date::text || ').',
          'leave',
          jsonb_build_object('request_id', NEW.id, 'action', 'pending_checker1')
        );
      END LOOP;

    ELSIF NEW.status = 'pending_checker2' THEN
      -- Notify the filer's direct manager
      SELECT manager_id INTO v_manager_id FROM public.users WHERE id = NEW.user_id;
      IF v_manager_id IS NOT NULL THEN
        PERFORM public.create_notification(
          v_manager_id,
          'Leave Request Awaiting Your Approval',
          v_user_name || '''s ' || v_lt_name || ' request ('
            || NEW.start_date::text || ' – ' || NEW.end_date::text
            || ') has been endorsed by HR and is awaiting your review.',
          'leave',
          jsonb_build_object('request_id', NEW.id, 'action', 'pending_checker2')
        );
      END IF;

    ELSIF NEW.status = 'pending_approver' THEN
      -- Fan out to all active ceo + super_admin users
      FOR v_rec IN
        SELECT id FROM public.users
        WHERE role IN ('ceo', 'super_admin') AND is_active = true AND deleted_at IS NULL
      LOOP
        PERFORM public.create_notification(
          v_rec.id,
          'Leave Request Awaiting Final Approval',
          v_user_name || '''s ' || v_lt_name || ' request ('
            || NEW.start_date::text || ' – ' || NEW.end_date::text
            || ') requires your final approval.',
          'leave',
          jsonb_build_object('request_id', NEW.id, 'action', 'pending_approver')
        );
      END LOOP;

    ELSIF NEW.status = 'approved' THEN
      PERFORM public.create_notification(
        NEW.user_id,
        'Leave Request Approved',
        'Your ' || v_lt_name || ' request ('
          || NEW.start_date::text || ' – ' || NEW.end_date::text || ') has been approved.',
        'leave',
        jsonb_build_object('request_id', NEW.id, 'action', 'approved')
      );

    ELSIF NEW.status = 'rejected' THEN
      PERFORM public.create_notification(
        NEW.user_id,
        'Leave Request Rejected',
        'Your ' || v_lt_name || ' request ('
          || NEW.start_date::text || ' – ' || NEW.end_date::text || ') was not approved'
          || CASE WHEN NEW.reviewer_comment IS NOT NULL
               THEN ': ' || NEW.reviewer_comment
               ELSE '.'
             END,
        'leave',
        jsonb_build_object('request_id', NEW.id, 'action', 'rejected')
      );

    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Re-create trigger (DROP + CREATE to replace the existing one from Phase 5)
-- Phase 5 created the trigger as trg_leave_request_notify; drop both names so
-- only a single notify trigger remains after this migration.
DROP TRIGGER IF EXISTS trg_leave_request_notify ON public.leave_requests;
DROP TRIGGER IF EXISTS trg_leave_change ON public.leave_requests;

CREATE TRIGGER trg_leave_change
  AFTER INSERT OR UPDATE ON public.leave_requests
  FOR EACH ROW EXECUTE FUNCTION public.notify_on_leave_change();

-- ─────────────────────────────────────────
-- 11. RLS — allow ceo role to read leave_requests
--     (existing policy covers hr_admin/super_admin; extend to ceo)
-- ─────────────────────────────────────────
DROP POLICY IF EXISTS "leave_requests_select" ON public.leave_requests;

CREATE POLICY "leave_requests_select" ON public.leave_requests
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.current_user_role() IN ('hr_admin', 'super_admin', 'ceo')
    OR EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = leave_requests.user_id
        AND u.manager_id = auth.uid()
    )
  );
