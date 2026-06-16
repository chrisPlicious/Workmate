-- Migration: leave_time_window
-- Adds start_time/end_time to leave_requests (nullable, back-compat)
-- Adds date_direction to leave_types
-- Rewrites calculate_leave_hours, submit_leave_request, submit_leave_request_for_employee

-- ─── Schema changes ───────────────────────────────────────────────────────────

ALTER TABLE leave_requests
  ADD COLUMN IF NOT EXISTS start_time time,
  ADD COLUMN IF NOT EXISTS end_time time;

ALTER TABLE leave_types
  ADD COLUMN IF NOT EXISTS date_direction text NOT NULL DEFAULT 'any'
  CHECK (date_direction IN ('past','future','any'));

-- ─── Seed: set date_direction for known types ─────────────────────────────────

UPDATE leave_types SET date_direction = 'past'   WHERE name IN ('Sick Leave', 'Emergency Leave');
UPDATE leave_types SET date_direction = 'future' WHERE name = 'Vacation Leave';

-- ─── Drop old function signatures (true replacement, not overloads) ──────────

DROP FUNCTION IF EXISTS calculate_leave_hours(date, date, boolean);
DROP FUNCTION IF EXISTS submit_leave_request(uuid, date, date, boolean, text, text);
DROP FUNCTION IF EXISTS submit_leave_request_for_employee(uuid, uuid, date, date, boolean, text, text);

-- ─── calculate_leave_hours (new signature with time-window + lunch deduction) ─

CREATE OR REPLACE FUNCTION public.calculate_leave_hours(
  p_start      date,
  p_end        date,
  p_start_time time,
  p_end_time   time
) RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total       numeric := 0;
  v_cur         date;
  v_raw_hours   numeric;
  v_lunch_start time := '12:00:00';
  v_lunch_end   time := '13:00:00';
  v_overlap     numeric;
  v_per_day     numeric;
BEGIN
  IF p_end_time <= p_start_time THEN
    RAISE EXCEPTION 'end_time must be after start_time';
  END IF;

  -- Raw hours in the window
  v_raw_hours := EXTRACT(EPOCH FROM (p_end_time - p_start_time)) / 3600.0;

  -- Lunch overlap: how much of [start_time, end_time] overlaps with [12:00, 13:00]
  v_overlap := GREATEST(0,
    EXTRACT(EPOCH FROM (
      LEAST(p_end_time, v_lunch_end) - GREATEST(p_start_time, v_lunch_start)
    )) / 3600.0
  );

  v_per_day := LEAST(8, GREATEST(0, v_raw_hours - v_overlap));

  IF v_per_day <= 0 THEN
    RAISE EXCEPTION 'Time window yields 0 working hours after lunch deduction';
  END IF;

  v_cur := p_start;
  WHILE v_cur <= p_end LOOP
    -- Skip weekends (0=Sun, 6=Sat)
    IF EXTRACT(DOW FROM v_cur) NOT IN (0, 6) THEN
      -- Skip holidays
      IF NOT EXISTS (
        SELECT 1 FROM public.holidays WHERE holiday_date = v_cur
      ) THEN
        v_total := v_total + v_per_day;
      END IF;
    END IF;
    v_cur := v_cur + INTERVAL '1 day';
  END LOOP;

  RETURN v_total;
END;
$$;

GRANT EXECUTE ON FUNCTION public.calculate_leave_hours(date, date, time, time) TO authenticated;

-- ─── submit_leave_request → creates a draft only ─────────────────────────────
--    Updated from 20260615000000: adds p_start_time/p_end_time + date_direction
--    guard; keeps draft-only behaviour, audit log, and no balance hold (that
--    happens at endorse). Balance/overlap checks stay in endorse_leave_request.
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
  v_user_id    uuid := auth.uid();
  v_hours      numeric;
  v_request_id uuid;
  v_direction  text;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Validate the leave type and enforce its date direction
  SELECT date_direction INTO v_direction
  FROM public.leave_types
  WHERE id = p_leave_type_id AND is_active = TRUE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Leave type not found or inactive';
  END IF;

  IF v_direction = 'past' AND p_start_date > current_date THEN
    RAISE EXCEPTION 'This leave type can only be filed for past or today dates';
  END IF;

  IF v_direction = 'future' AND p_start_date < current_date THEN
    RAISE EXCEPTION 'This leave type can only be filed for today or future dates';
  END IF;

  v_hours := public.calculate_leave_hours(p_start_date, p_end_date, p_start_time, p_end_time);
  IF v_hours = 0 THEN
    RAISE EXCEPTION 'No working hours in selected date range';
  END IF;

  -- Insert as draft (no balance hold yet)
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
--    Updated from 20260615000000: adds p_start_time/p_end_time + date_direction
--    guard. Preserves all established logic — overlap check, balance lock +
--    insufficient-balance check, manager-based routing (pending_checker2 when a
--    manager exists, else pending_approver), pending_hours HOLD, checker1 auto-
--    completion (HR is Checker 1), and the leave.submit_for_employee audit.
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
BEGIN
  v_caller_role := public.current_user_role();
  IF v_caller_role NOT IN ('hr_admin', 'super_admin') THEN
    RAISE EXCEPTION 'Only HR admins can file leave on behalf of employees';
  END IF;

  -- Validate the leave type and enforce its date direction
  SELECT date_direction INTO v_direction
  FROM public.leave_types
  WHERE id = p_leave_type_id AND is_active = TRUE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Leave type not found or inactive';
  END IF;

  IF v_direction = 'past' AND p_start_date > current_date THEN
    RAISE EXCEPTION 'This leave type can only be filed for past or today dates';
  END IF;

  IF v_direction = 'future' AND p_start_date < current_date THEN
    RAISE EXCEPTION 'This leave type can only be filed for today or future dates';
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

  -- HR auto-completes Checker 1; route to Checker 2 if employee has a manager, else to Approver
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
