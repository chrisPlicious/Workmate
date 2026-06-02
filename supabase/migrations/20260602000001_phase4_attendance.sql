-- Phase 4 — Attendance & Time Tracking
-- Risk: 🟢 Low (new table only, no existing data touched)

-- ─────────────────────────────────────────
-- attendance_logs
-- One row per employee per work_date. Single shift per day (plan assumption 3).
-- ─────────────────────────────────────────
CREATE TABLE public.attendance_logs (
  id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid        NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  work_date     date        NOT NULL,
  clock_in_at   timestamptz,
  clock_out_at  timestamptz,
  status        text        NOT NULL DEFAULT 'present'
    CHECK (status IN ('present', 'absent', 'late', 'half_day', 'on_leave')),
  location_lat  numeric(10,7),
  location_lng  numeric(10,7),
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, work_date)
);

CREATE TRIGGER trg_attendance_logs_updated_at
  BEFORE UPDATE ON public.attendance_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Indexes for common access patterns
CREATE INDEX idx_attendance_logs_user_date  ON public.attendance_logs(user_id, work_date DESC);
CREATE INDEX idx_attendance_logs_work_date  ON public.attendance_logs(work_date DESC);
CREATE INDEX idx_attendance_logs_status     ON public.attendance_logs(status);

-- ─────────────────────────────────────────
-- clock_in — server timestamp is authoritative
-- Determines status by comparing clock_in time against company cutoff (in company TZ).
-- If employee has an approved leave for today → status = 'on_leave'.
-- GPS location optional: captured when gps_required; null on denial; clock-in still succeeds.
-- ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.clock_in(
  p_location_lat numeric DEFAULT NULL,
  p_location_lng numeric DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id     uuid := auth.uid();
  v_tz          text;
  v_cutoff      time;
  v_today       date;
  v_time_local  time;
  v_status      text;
  v_log_id      uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT timezone, attendance_cutoff_time
  INTO v_tz, v_cutoff
  FROM public.company_settings
  LIMIT 1;

  -- Resolve today and current time in company timezone
  v_today      := (now() AT TIME ZONE v_tz)::date;
  v_time_local := (now() AT TIME ZONE v_tz)::time;

  -- Prevent duplicate clock-in for today
  IF EXISTS (
    SELECT 1 FROM public.attendance_logs
    WHERE user_id = v_user_id AND work_date = v_today
  ) THEN
    RAISE EXCEPTION 'Already have an attendance record for today';
  END IF;

  -- On approved leave today → on_leave
  IF EXISTS (
    SELECT 1 FROM public.leave_requests
    WHERE user_id = v_user_id
      AND status = 'approved'
      AND start_date <= v_today
      AND end_date >= v_today
  ) THEN
    v_status := 'on_leave';
  ELSIF v_time_local > v_cutoff THEN
    v_status := 'late';
  ELSE
    v_status := 'present';
  END IF;

  INSERT INTO public.attendance_logs (
    user_id, work_date, clock_in_at, status, location_lat, location_lng
  ) VALUES (
    v_user_id, v_today, now(), v_status, p_location_lat, p_location_lng
  )
  RETURNING id INTO v_log_id;

  PERFORM public.write_audit(
    'attendance.clock_in',
    'attendance_logs',
    v_log_id,
    NULL,
    jsonb_build_object('work_date', v_today, 'status', v_status)
  );

  RETURN v_log_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.clock_in TO authenticated;

-- ─────────────────────────────────────────
-- clock_out
-- ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.clock_out()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_tz      text;
  v_today   date;
  v_log     record;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT timezone INTO v_tz FROM public.company_settings LIMIT 1;
  v_today := (now() AT TIME ZONE v_tz)::date;

  SELECT * INTO v_log
  FROM public.attendance_logs
  WHERE user_id = v_user_id AND work_date = v_today
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No clock-in record found for today';
  END IF;

  IF v_log.clock_out_at IS NOT NULL THEN
    RAISE EXCEPTION 'Already clocked out today';
  END IF;

  UPDATE public.attendance_logs
  SET clock_out_at = now()
  WHERE id = v_log.id;

  PERFORM public.write_audit(
    'attendance.clock_out',
    'attendance_logs',
    v_log.id,
    jsonb_build_object('clock_out_at', NULL),
    jsonb_build_object('clock_out_at', now())
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.clock_out TO authenticated;

-- ─────────────────────────────────────────
-- mark_absent_for_today — called by daily cron Edge Function after cutoff
-- Inserts absent rows for all active employees with no attendance record today
-- and no approved leave today.
-- ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.mark_absent_for_today()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tz    text;
  v_today date;
  v_count integer := 0;
BEGIN
  SELECT timezone INTO v_tz FROM public.company_settings LIMIT 1;
  v_today := (now() AT TIME ZONE v_tz)::date;

  INSERT INTO public.attendance_logs (user_id, work_date, status)
  SELECT u.id, v_today, 'absent'
  FROM public.users u
  WHERE u.is_active = true
    AND u.deleted_at IS NULL
    -- No attendance record for today
    AND NOT EXISTS (
      SELECT 1 FROM public.attendance_logs al
      WHERE al.user_id = u.id AND al.work_date = v_today
    )
    -- No approved leave for today
    AND NOT EXISTS (
      SELECT 1 FROM public.leave_requests lr
      WHERE lr.user_id = u.id
        AND lr.status = 'approved'
        AND lr.start_date <= v_today
        AND lr.end_date >= v_today
    );

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- Only service role (Edge Function) may call this
REVOKE EXECUTE ON FUNCTION public.mark_absent_for_today FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.mark_absent_for_today FROM authenticated;
GRANT EXECUTE ON FUNCTION public.mark_absent_for_today TO service_role;

-- ─────────────────────────────────────────
-- Row Level Security
-- ─────────────────────────────────────────
ALTER TABLE public.attendance_logs ENABLE ROW LEVEL SECURITY;

-- Employee: own records only
CREATE POLICY "attendance_logs_select_own" ON public.attendance_logs
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.current_user_role() IN ('hr_admin', 'super_admin')
    OR EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = attendance_logs.user_id
        AND u.manager_id = auth.uid()
    )
  );

-- No direct INSERT/UPDATE from client — use RPCs (clock_in / clock_out / mark_absent_for_today)
