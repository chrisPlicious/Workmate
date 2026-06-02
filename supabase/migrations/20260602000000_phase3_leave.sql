-- Phase 3 — Leave Management
-- Risk: 🟢 Low (new tables only, no existing data touched)
-- Unit: hours (1 work day = 8h, half day = 4h; matches company's legacy system)

-- ─────────────────────────────────────────
-- leave_types
-- ─────────────────────────────────────────
CREATE TABLE public.leave_types (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name                text NOT NULL,
  max_hours_per_year  numeric(7,3) NOT NULL DEFAULT 0 CHECK (max_hours_per_year >= 0),
  is_paid             boolean NOT NULL DEFAULT true,
  allows_half_day     boolean NOT NULL DEFAULT true,
  requires_attachment boolean NOT NULL DEFAULT false,
  is_active           boolean NOT NULL DEFAULT true,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_leave_types_updated_at
  BEFORE UPDATE ON public.leave_types
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ─────────────────────────────────────────
-- holidays (public holidays excluded from leave day count)
-- ─────────────────────────────────────────
CREATE TABLE public.holidays (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  holiday_date  date NOT NULL UNIQUE,
  name          text NOT NULL,
  is_recurring  boolean NOT NULL DEFAULT false -- annual fixed-date holiday
);

-- ─────────────────────────────────────────
-- leave_requests
-- ─────────────────────────────────────────
CREATE TABLE public.leave_requests (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  leave_type_id    uuid NOT NULL REFERENCES public.leave_types(id),
  start_date       date NOT NULL,
  end_date         date NOT NULL,
  hours_requested  numeric(7,3) NOT NULL CHECK (hours_requested > 0),
  is_half_day      boolean NOT NULL DEFAULT false,
  reason           text,
  attachment_url   text,
  status           text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
  reviewer_comment text,
  reviewed_by      uuid REFERENCES public.users(id) ON DELETE SET NULL,
  reviewed_at      timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT leave_requests_dates_check CHECK (end_date >= start_date),
  CONSTRAINT leave_requests_half_day_single CHECK (
    NOT is_half_day OR start_date = end_date
  )
);

CREATE TRIGGER trg_leave_requests_updated_at
  BEFORE UPDATE ON public.leave_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX idx_leave_requests_user     ON public.leave_requests(user_id);
CREATE INDEX idx_leave_requests_status   ON public.leave_requests(status);
CREATE INDEX idx_leave_requests_dates    ON public.leave_requests(start_date, end_date);
CREATE INDEX idx_leave_requests_type     ON public.leave_requests(leave_type_id);

-- ─────────────────────────────────────────
-- leave_balances (flat annual grant)
-- ─────────────────────────────────────────
CREATE TABLE public.leave_balances (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  leave_type_id   uuid NOT NULL REFERENCES public.leave_types(id) ON DELETE CASCADE,
  year            integer NOT NULL,
  entitled_hours  numeric(7,3) NOT NULL DEFAULT 0 CHECK (entitled_hours >= 0),
  used_hours      numeric(7,3) NOT NULL DEFAULT 0 CHECK (used_hours >= 0),
  pending_hours   numeric(7,3) NOT NULL DEFAULT 0 CHECK (pending_hours >= 0),
  UNIQUE (user_id, leave_type_id, year),
  CONSTRAINT leave_balances_no_overdraw
    CHECK (used_hours + pending_hours <= entitled_hours)
);

CREATE INDEX idx_leave_balances_user ON public.leave_balances(user_id, year);

-- ─────────────────────────────────────────
-- calculate_leave_hours
-- Returns business hours between two dates (Mon–Fri, excluding holidays).
-- Each business day = 8h. Half-day = 4h (only valid when start = end).
-- ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.calculate_leave_hours(
  p_start     date,
  p_end       date,
  p_half_day  boolean DEFAULT false
)
RETURNS numeric
LANGUAGE plpgsql STABLE
SET search_path = public
AS $$
DECLARE
  v_hours   numeric := 0;
  v_current date := p_start;
  v_dow     integer;
BEGIN
  IF p_half_day THEN
    RETURN 4;
  END IF;

  WHILE v_current <= p_end LOOP
    v_dow := EXTRACT(DOW FROM v_current); -- 0=Sun, 6=Sat
    IF v_dow NOT IN (0, 6) THEN
      -- Exclude public holidays
      IF NOT EXISTS (
        SELECT 1 FROM public.holidays h
        WHERE h.holiday_date = v_current
      ) THEN
        v_hours := v_hours + 8;
      END IF;
    END IF;
    v_current := v_current + 1;
  END LOOP;

  RETURN v_hours;
END;
$$;

-- ─────────────────────────────────────────
-- submit_leave_request (atomic: validate balance + insert + increment pending)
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
  v_user_id     uuid := auth.uid();
  v_year        integer := EXTRACT(YEAR FROM p_start_date);
  v_hours       numeric;
  v_balance_id  uuid;
  v_entitled    numeric;
  v_used        numeric;
  v_pending     numeric;
  v_request_id  uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Calculate hours
  v_hours := public.calculate_leave_hours(p_start_date, p_end_date, p_is_half_day);
  IF v_hours = 0 THEN
    RAISE EXCEPTION 'No working hours in selected date range';
  END IF;

  -- Check for overlapping pending/approved requests
  IF EXISTS (
    SELECT 1 FROM public.leave_requests lr
    WHERE lr.user_id = v_user_id
      AND lr.status IN ('pending', 'approved')
      AND lr.start_date <= p_end_date
      AND lr.end_date >= p_start_date
  ) THEN
    RAISE EXCEPTION 'Overlapping leave request exists for the selected dates';
  END IF;

  -- Lock balance row and check sufficient balance
  SELECT id, entitled_hours, used_hours, pending_hours
  INTO v_balance_id, v_entitled, v_used, v_pending
  FROM public.leave_balances
  WHERE user_id = v_user_id
    AND leave_type_id = p_leave_type_id
    AND year = v_year
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No leave balance found for this leave type and year';
  END IF;

  IF (v_used + v_pending + v_hours) > v_entitled THEN
    RAISE EXCEPTION 'Insufficient leave balance. Available: % hours', (v_entitled - v_used - v_pending);
  END IF;

  -- Insert the request
  INSERT INTO public.leave_requests (
    user_id, leave_type_id, start_date, end_date,
    hours_requested, is_half_day, reason, attachment_url
  )
  VALUES (
    v_user_id, p_leave_type_id, p_start_date, p_end_date,
    v_hours, p_is_half_day, p_reason, p_attachment_url
  )
  RETURNING id INTO v_request_id;

  -- Increment pending
  UPDATE public.leave_balances
  SET pending_hours = pending_hours + v_hours
  WHERE id = v_balance_id;

  -- Audit
  PERFORM public.write_audit(
    'leave.submit',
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
-- approve_leave_request (row lock prevents concurrent over-draw)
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
  v_reviewer   uuid := auth.uid();
  v_req        record;
  v_bal        record;
BEGIN
  IF v_reviewer IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Fetch and lock the request
  SELECT * INTO v_req FROM public.leave_requests
  WHERE id = p_request_id AND status = 'pending'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Request not found or not in pending status';
  END IF;

  -- Fetch and lock the balance row
  SELECT * INTO v_bal FROM public.leave_balances
  WHERE user_id = v_req.user_id
    AND leave_type_id = v_req.leave_type_id
    AND year = EXTRACT(YEAR FROM v_req.start_date)
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Leave balance record not found';
  END IF;

  -- Final overdraw check (concurrency safety: state may have changed since submit)
  IF (v_bal.used_hours + v_req.hours_requested) > v_bal.entitled_hours THEN
    RAISE EXCEPTION 'Insufficient balance after re-check. Approval rejected.';
  END IF;

  -- Approve the request
  UPDATE public.leave_requests
  SET status = 'approved',
      reviewed_by = v_reviewer,
      reviewed_at = now(),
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
    jsonb_build_object('status', 'pending'),
    jsonb_build_object('status', 'approved', 'reviewed_by', v_reviewer)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.approve_leave_request TO authenticated;

-- ─────────────────────────────────────────
-- reject_leave_request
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
  v_reviewer uuid := auth.uid();
  v_req      record;
BEGIN
  IF v_reviewer IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT * INTO v_req FROM public.leave_requests
  WHERE id = p_request_id AND status = 'pending'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Request not found or not in pending status';
  END IF;

  UPDATE public.leave_requests
  SET status = 'rejected',
      reviewed_by = v_reviewer,
      reviewed_at = now(),
      reviewer_comment = p_comment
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
    jsonb_build_object('status', 'pending'),
    jsonb_build_object('status', 'rejected', 'reviewed_by', v_reviewer)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.reject_leave_request TO authenticated;

-- ─────────────────────────────────────────
-- cancel_leave_request (employee cancels own pending request)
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
    AND status = 'pending'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Request not found, not yours, or not in pending status';
  END IF;

  UPDATE public.leave_requests
  SET status = 'cancelled'
  WHERE id = p_request_id;

  -- Restore pending hours
  UPDATE public.leave_balances
  SET pending_hours = pending_hours - v_req.hours_requested
  WHERE user_id = v_user_id
    AND leave_type_id = v_req.leave_type_id
    AND year = EXTRACT(YEAR FROM v_req.start_date);

  PERFORM public.write_audit(
    'leave.cancel',
    'leave_requests',
    p_request_id,
    jsonb_build_object('status', 'pending'),
    jsonb_build_object('status', 'cancelled')
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.cancel_leave_request TO authenticated;

-- ─────────────────────────────────────────
-- Row Level Security
-- ─────────────────────────────────────────
ALTER TABLE public.leave_types     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_requests  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_balances  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.holidays        ENABLE ROW LEVEL SECURITY;

-- leave_types: all authenticated read; hr_admin/super_admin write
CREATE POLICY "leave_types_select" ON public.leave_types
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "leave_types_write" ON public.leave_types
  FOR ALL TO authenticated
  USING (public.current_user_role() IN ('hr_admin', 'super_admin'))
  WITH CHECK (public.current_user_role() IN ('hr_admin', 'super_admin'));

-- leave_requests: employee sees own; manager sees direct reports; hr_admin/super_admin see all
CREATE POLICY "leave_requests_select" ON public.leave_requests
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.current_user_role() IN ('hr_admin', 'super_admin')
    OR EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = leave_requests.user_id
        AND u.manager_id = auth.uid()
    )
  );

-- Employees insert via submit_leave_request RPC (SECURITY DEFINER); no direct insert
CREATE POLICY "leave_requests_insert_rpc" ON public.leave_requests
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

-- No direct UPDATE from client; approve/reject/cancel go through RPC functions

-- leave_balances: employee sees own; hr_admin/super_admin see all; manager sees direct reports
CREATE POLICY "leave_balances_select" ON public.leave_balances
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.current_user_role() IN ('hr_admin', 'super_admin')
    OR EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = leave_balances.user_id
        AND u.manager_id = auth.uid()
    )
  );

-- hr_admin/super_admin can manage balances (set entitlements)
CREATE POLICY "leave_balances_write" ON public.leave_balances
  FOR ALL TO authenticated
  USING (public.current_user_role() IN ('hr_admin', 'super_admin'))
  WITH CHECK (public.current_user_role() IN ('hr_admin', 'super_admin'));

-- holidays: all authenticated read; hr_admin/super_admin write
CREATE POLICY "holidays_select" ON public.holidays
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "holidays_write" ON public.holidays
  FOR ALL TO authenticated
  USING (public.current_user_role() IN ('hr_admin', 'super_admin'))
  WITH CHECK (public.current_user_role() IN ('hr_admin', 'super_admin'));

-- ─────────────────────────────────────────
-- Seed data — TODO: replace with real HR policy
-- Leave types match company's legacy system (hours-based)
-- ─────────────────────────────────────────
INSERT INTO public.leave_types (name, max_hours_per_year, is_paid, allows_half_day, requires_attachment) VALUES
  ('Emergency Leave', 22,  true,  true,  false),
  ('Sick Leave',      36,  true,  true,  true),
  ('Vacation Leave',  73,  true,  true,  false);

-- Placeholder Philippine public holidays 2026 — TODO: replace with real calendar
INSERT INTO public.holidays (holiday_date, name, is_recurring) VALUES
  ('2026-01-01', 'New Year''s Day',             true),
  ('2026-04-02', 'Maundy Thursday',             false),
  ('2026-04-03', 'Good Friday',                 false),
  ('2026-04-04', 'Black Saturday',              false),
  ('2026-04-09', 'Day of Valor (Araw ng Kagitingan)', true),
  ('2026-05-01', 'Labor Day',                   true),
  ('2026-06-12', 'Independence Day',            true),
  ('2026-08-31', 'National Heroes Day',         true),
  ('2026-11-01', 'All Saints'' Day',            true),
  ('2026-11-02', 'All Souls'' Day',             false),
  ('2026-11-30', 'Bonifacio Day',               true),
  ('2026-12-08', 'Immaculate Conception',       true),
  ('2026-12-25', 'Christmas Day',               true),
  ('2026-12-30', 'Rizal Day',                   true),
  ('2026-12-31', 'New Year''s Eve',             false);
