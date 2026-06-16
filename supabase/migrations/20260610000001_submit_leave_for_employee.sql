-- HR admin files leave on behalf of an employee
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
  v_caller_role text;
  v_year        integer := EXTRACT(YEAR FROM p_start_date);
  v_hours       numeric;
  v_balance_id  uuid;
  v_entitled    numeric;
  v_used        numeric;
  v_pending     numeric;
  v_request_id  uuid;
BEGIN
  v_caller_role := public.current_user_role();
  IF v_caller_role NOT IN ('hr_admin', 'super_admin') THEN
    RAISE EXCEPTION 'Only HR admins can file leave on behalf of employees';
  END IF;

  v_hours := public.calculate_leave_hours(p_start_date, p_end_date, p_is_half_day);
  IF v_hours = 0 THEN
    RAISE EXCEPTION 'No working hours in selected date range';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.leave_requests lr
    WHERE lr.user_id = p_target_user_id
      AND lr.status IN ('pending', 'approved')
      AND lr.start_date <= p_end_date
      AND lr.end_date >= p_start_date
  ) THEN
    RAISE EXCEPTION 'Employee already has a leave request overlapping this date range';
  END IF;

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

  INSERT INTO public.leave_requests (
    user_id, leave_type_id, start_date, end_date,
    hours_requested, is_half_day, reason, attachment_url
  )
  VALUES (
    p_target_user_id, p_leave_type_id, p_start_date, p_end_date,
    v_hours, p_is_half_day, p_reason, p_attachment_url
  )
  RETURNING id INTO v_request_id;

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
      'filed_by', auth.uid(),
      'leave_type_id', p_leave_type_id,
      'start_date', p_start_date,
      'end_date', p_end_date,
      'hours_requested', v_hours
    )
  );

  RETURN v_request_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_leave_request_for_employee TO authenticated;
