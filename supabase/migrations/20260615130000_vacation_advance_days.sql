-- Migration: vacation_advance_days
-- Adds min_advance_days to leave_types; enforces advance-notice window in both
-- submit_leave_request and submit_leave_request_for_employee.

-- ─── Schema ──────────────────────────────────────────────────────────────────

ALTER TABLE public.leave_types
  ADD COLUMN IF NOT EXISTS min_advance_days integer NOT NULL DEFAULT 0
  CHECK (min_advance_days >= 0);

-- ─── Seed ────────────────────────────────────────────────────────────────────

UPDATE public.leave_types SET min_advance_days = 3 WHERE name = 'Vacation Leave';

-- ─── submit_leave_request ─────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.submit_leave_request(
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
  v_user_id         uuid := auth.uid();
  v_hours           numeric;
  v_request_id      uuid;
  v_direction       text;
  v_min_advance     integer;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT date_direction, min_advance_days
    INTO v_direction, v_min_advance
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

  INSERT INTO public.leave_requests (
    user_id, leave_type_id, start_date, end_date,
    start_time, end_time,
    hours_requested, is_half_day, reason, attachment_url,
    status
  )
  VALUES (
    v_user_id, p_leave_type_id, p_start_date, p_end_date,
    p_start_time, p_end_time,
    v_hours, FALSE, p_reason, p_attachment_url,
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

GRANT EXECUTE ON FUNCTION public.submit_leave_request(uuid, date, date, time, time, text, text) TO authenticated;

-- ─── submit_leave_request_for_employee ───────────────────────────────────────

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
  v_caller_id    uuid := auth.uid();
  v_caller_role  text;
  v_year         integer := EXTRACT(YEAR FROM p_start_date);
  v_hours        numeric;
  v_balance_id   uuid;
  v_entitled     numeric;
  v_used         numeric;
  v_pending      numeric;
  v_request_id   uuid;
  v_manager_id   uuid;
  v_first_status text;
  v_direction    text;
  v_min_advance  integer;
BEGIN
  v_caller_role := public.current_user_role();
  IF v_caller_role NOT IN ('hr_admin', 'super_admin') THEN
    RAISE EXCEPTION 'Only HR admins can file leave on behalf of employees';
  END IF;

  SELECT date_direction, min_advance_days
    INTO v_direction, v_min_advance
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

GRANT EXECUTE ON FUNCTION public.submit_leave_request_for_employee(uuid, uuid, date, date, time, time, text, text) TO authenticated;
