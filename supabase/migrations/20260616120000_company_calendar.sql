-- Migration: company_calendar
-- Extends public.holidays into a full company calendar with event types,
-- descriptions, and tentative flags. Updates calculate_leave_hours to skip
-- only legal/special holidays (not paydays or corporate events).

-- ─── Schema ──────────────────────────────────────────────────────────────────

ALTER TABLE public.holidays
  ADD COLUMN IF NOT EXISTS event_type  text    NOT NULL DEFAULT 'legal_holiday',
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS is_tentative boolean NOT NULL DEFAULT false;

ALTER TABLE public.holidays
  ADD CONSTRAINT holidays_event_type_check
  CHECK (event_type IN ('legal_holiday', 'special_holiday', 'corporate_event', 'payday'));

-- A date can have multiple event types (e.g., Dec 8 = payday + special holiday)
ALTER TABLE public.holidays
  DROP CONSTRAINT IF EXISTS holidays_holiday_date_key;

ALTER TABLE public.holidays
  ADD CONSTRAINT holidays_holiday_date_event_type_key
  UNIQUE (holiday_date, event_type);

-- ─── calculate_leave_hours: filter to non-working days only ──────────────────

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

  v_raw_hours := EXTRACT(EPOCH FROM (p_end_time - p_start_time)) / 3600.0;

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
    IF EXTRACT(DOW FROM v_cur) NOT IN (0, 6) THEN
      -- Only skip legal and special holidays; paydays/corporate events are working days
      IF NOT EXISTS (
        SELECT 1 FROM public.holidays
        WHERE holiday_date = v_cur
          AND event_type IN ('legal_holiday', 'special_holiday')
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

-- ─── Seed: PH 2026 Legal Holidays ────────────────────────────────────────────

INSERT INTO public.holidays (holiday_date, name, event_type, is_recurring, description) VALUES
  ('2026-01-01', 'New Year''s Day',                        'legal_holiday',   true,  NULL),
  ('2026-04-02', 'Maundy Thursday',                        'legal_holiday',   false, NULL),
  ('2026-04-03', 'Good Friday',                            'legal_holiday',   false, NULL),
  ('2026-04-09', 'Day of Valor (Araw ng Kagitingan)',       'legal_holiday',   true,  NULL),
  ('2026-05-01', 'Labor Day',                              'legal_holiday',   true,  NULL),
  ('2026-06-12', 'Independence Day',                       'legal_holiday',   true,  NULL),
  ('2026-08-21', 'Ninoy Aquino Day',                       'legal_holiday',   true,  NULL),
  ('2026-08-31', 'National Heroes Day',                    'legal_holiday',   false, 'Last Monday of August'),
  ('2026-11-30', 'Bonifacio Day',                          'legal_holiday',   true,  NULL),
  ('2026-12-25', 'Christmas Day',                          'legal_holiday',   true,  NULL),
  ('2026-12-30', 'Rizal Day',                              'legal_holiday',   true,  NULL)
ON CONFLICT (holiday_date, event_type) DO NOTHING;

-- ─── Seed: PH 2026 Special Non-Working Holidays ──────────────────────────────

INSERT INTO public.holidays (holiday_date, name, event_type, is_recurring, description) VALUES
  ('2026-02-25', 'EDSA People Power Revolution Anniversary', 'special_holiday', true,  NULL),
  ('2026-04-04', 'Black Saturday',                           'special_holiday', false, NULL),
  ('2026-11-01', 'All Saints'' Day',                         'special_holiday', true,  NULL),
  ('2026-11-02', 'All Souls'' Day',                          'special_holiday', true,  NULL),
  ('2026-12-08', 'Feast of the Immaculate Conception',       'special_holiday', true,  NULL),
  ('2026-12-24', 'Christmas Eve',                            'special_holiday', true,  NULL),
  ('2026-12-31', 'New Year''s Eve',                          'special_holiday', true,  NULL)
ON CONFLICT (holiday_date, event_type) DO NOTHING;

-- ─── Seed: Tentative Islamic Holidays 2026 ───────────────────────────────────

INSERT INTO public.holidays (holiday_date, name, event_type, is_recurring, is_tentative, description) VALUES
  ('2026-03-20', 'Eid''l Fitr (End of Ramadan)',  'legal_holiday', false, true, 'Exact date subject to moon sighting'),
  ('2026-05-27', 'Eid''l Adha (Feast of Sacrifice)', 'legal_holiday', false, true, 'Exact date subject to moon sighting')
ON CONFLICT (holiday_date, event_type) DO NOTHING;

-- ─── Seed: 2026 Paydays ───────────────────────────────────────────────────────

INSERT INTO public.holidays (holiday_date, name, event_type, is_recurring, description) VALUES
  ('2026-01-15', 'Payday', 'payday', false, NULL),
  ('2026-01-30', 'Payday', 'payday', false, NULL),
  ('2026-02-13', 'Payday', 'payday', false, NULL),
  ('2026-02-27', 'Payday', 'payday', false, NULL),
  ('2026-03-13', 'Payday', 'payday', false, NULL),
  ('2026-03-31', 'Payday', 'payday', false, NULL),
  ('2026-04-15', 'Payday', 'payday', false, NULL),
  ('2026-04-30', 'Payday', 'payday', false, NULL),
  ('2026-05-15', 'Payday', 'payday', false, NULL),
  ('2026-05-29', 'Payday', 'payday', false, NULL),
  ('2026-06-13', 'Payday', 'payday', false, NULL),
  ('2026-06-30', 'Payday', 'payday', false, NULL),
  ('2026-07-15', 'Payday', 'payday', false, NULL),
  ('2026-07-31', 'Payday', 'payday', false, NULL),
  ('2026-08-14', 'Payday', 'payday', false, NULL),
  ('2026-08-31', 'Payday', 'payday', false, NULL),
  ('2026-09-09', 'Payday', 'payday', false, NULL),
  ('2026-09-30', 'Payday', 'payday', false, NULL),
  ('2026-10-15', 'Payday', 'payday', false, NULL),
  ('2026-10-30', 'Payday', 'payday', false, NULL),
  ('2026-11-13', 'Payday', 'payday', false, NULL),
  ('2026-11-28', 'Payday', 'payday', false, NULL),
  ('2026-12-08', 'Payday', 'payday', false, NULL),
  ('2026-12-24', 'Payday', 'payday', false, NULL),
  ('2026-12-31', 'Payday', 'payday', false, NULL)
ON CONFLICT (holiday_date, event_type) DO NOTHING;
