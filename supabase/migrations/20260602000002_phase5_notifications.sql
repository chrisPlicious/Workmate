-- Phase 5 — Approvals & Notifications
-- Risk: 🟢 Low (new tables only; leave RPCs extended via trigger, no signature changes)

-- ─────────────────────────────────────────
-- notifications
-- ─────────────────────────────────────────
CREATE TABLE public.notifications (
  id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid        NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title      text        NOT NULL,
  body       text        NOT NULL,
  type       text        NOT NULL DEFAULT 'system'
    CHECK (type IN ('leave', 'payslip', 'announcement', 'birthday', 'system')),
  is_read    boolean     NOT NULL DEFAULT false,
  metadata   jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_notifications_user_unread ON public.notifications(user_id, is_read, created_at DESC);
CREATE INDEX idx_notifications_type        ON public.notifications(type);

-- Enable Realtime for live unread badge
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;

-- ─────────────────────────────────────────
-- announcements
-- ─────────────────────────────────────────
CREATE TABLE public.announcements (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  title        text        NOT NULL,
  body         text        NOT NULL,
  created_by   uuid        REFERENCES public.users(id) ON DELETE SET NULL,
  published_at timestamptz NOT NULL DEFAULT now(),
  target_role  text        CHECK (target_role IN ('employee', 'manager', 'hr_admin', 'super_admin')),
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_announcements_published ON public.announcements(published_at DESC);

-- ─────────────────────────────────────────
-- Row Level Security
-- ─────────────────────────────────────────
ALTER TABLE public.notifications  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements  ENABLE ROW LEVEL SECURITY;

-- notifications: user sees own only
CREATE POLICY "notifications_select_own" ON public.notifications
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- notifications: user marks own as read
CREATE POLICY "notifications_update_own" ON public.notifications
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- announcements: all authenticated read
CREATE POLICY "announcements_select" ON public.announcements
  FOR SELECT TO authenticated
  USING (true);

-- announcements: hr_admin/super_admin write
CREATE POLICY "announcements_write" ON public.announcements
  FOR ALL TO authenticated
  USING (public.current_user_role() IN ('hr_admin', 'super_admin'))
  WITH CHECK (public.current_user_role() IN ('hr_admin', 'super_admin'));

-- ─────────────────────────────────────────
-- create_notification — internal helper
-- SECURITY DEFINER: callable from triggers and service_role Edge Functions.
-- Bypasses RLS so any system actor can notify any user.
-- ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.create_notification(
  p_user_id  uuid,
  p_title    text,
  p_body     text,
  p_type     text  DEFAULT 'system',
  p_metadata jsonb DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_id uuid;
BEGIN
  INSERT INTO public.notifications (user_id, title, body, type, metadata)
  VALUES (p_user_id, p_title, p_body, p_type, p_metadata)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

-- Authenticated users may not call this directly; only internal triggers and service_role use it.
REVOKE EXECUTE ON FUNCTION public.create_notification FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.create_notification FROM authenticated;
GRANT  EXECUTE ON FUNCTION public.create_notification TO service_role;

-- ─────────────────────────────────────────
-- notify_on_leave_change — trigger function
-- Fires after INSERT (new request) or UPDATE (status change) on leave_requests.
-- INSERT  → notify manager if the employee has one.
-- UPDATE  → notify employee when status moves to approved or rejected.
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
BEGIN
  SELECT name INTO v_lt_name FROM public.leave_types WHERE id = NEW.leave_type_id;

  IF TG_OP = 'INSERT' THEN
    -- New request: notify employee's manager (if assigned)
    SELECT manager_id, full_name INTO v_manager_id, v_user_name
    FROM public.users WHERE id = NEW.user_id;

    IF v_manager_id IS NOT NULL THEN
      PERFORM public.create_notification(
        v_manager_id,
        'New Leave Request',
        v_user_name || ' submitted a ' || COALESCE(v_lt_name, 'leave')
          || ' request (' || NEW.start_date || ' – ' || NEW.end_date || ').',
        'leave',
        jsonb_build_object('request_id', NEW.id, 'action', 'submitted')
      );
    END IF;

  ELSIF TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status THEN
    IF NEW.status = 'approved' THEN
      PERFORM public.create_notification(
        NEW.user_id,
        'Leave Request Approved',
        'Your ' || COALESCE(v_lt_name, 'leave')
          || ' request (' || NEW.start_date || ' – ' || NEW.end_date || ') has been approved.',
        'leave',
        jsonb_build_object('request_id', NEW.id, 'action', 'approved')
      );

    ELSIF NEW.status = 'rejected' THEN
      PERFORM public.create_notification(
        NEW.user_id,
        'Leave Request Rejected',
        'Your ' || COALESCE(v_lt_name, 'leave')
          || ' request (' || NEW.start_date || ' – ' || NEW.end_date || ') has been rejected.'
          || CASE WHEN NEW.reviewer_comment IS NOT NULL
               THEN ' Comment: ' || NEW.reviewer_comment
               ELSE '' END,
        'leave',
        jsonb_build_object('request_id', NEW.id, 'action', 'rejected')
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_leave_request_notify
  AFTER INSERT OR UPDATE ON public.leave_requests
  FOR EACH ROW EXECUTE FUNCTION public.notify_on_leave_change();

-- ─────────────────────────────────────────
-- fan_out_announcement — trigger function
-- Fires after INSERT on announcements.
-- Inserts one notification row per targeted active user.
-- target_role NULL = all active users.
-- ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.fan_out_announcement()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.notifications (user_id, title, body, type, metadata)
  SELECT
    u.id,
    NEW.title,
    NEW.body,
    'announcement',
    jsonb_build_object('announcement_id', NEW.id)
  FROM public.users u
  WHERE u.is_active = true
    AND u.deleted_at IS NULL
    AND (NEW.target_role IS NULL OR u.role::text = NEW.target_role);

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_announcement_fanout
  AFTER INSERT ON public.announcements
  FOR EACH ROW EXECUTE FUNCTION public.fan_out_announcement();

-- ─────────────────────────────────────────
-- create_birthday_reminders — called by birthday-reminders Edge Function cron
-- Inserts birthday and work-anniversary notifications for today (company timezone).
-- Idempotent: skips users who already have a matching notification today.
-- Returns total rows inserted.
-- ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.create_birthday_reminders()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tz    text;
  v_today date;
  v_count integer := 0;
  v_rows  integer;
BEGIN
  SELECT timezone INTO v_tz FROM public.company_settings LIMIT 1;
  v_today := (now() AT TIME ZONE v_tz)::date;

  -- Birthday notifications
  INSERT INTO public.notifications (user_id, title, body, type, metadata)
  SELECT
    u.id,
    'Happy Birthday!',
    'Wishing you a wonderful birthday today!',
    'birthday',
    jsonb_build_object('event', 'birthday', 'date', v_today)
  FROM public.users u
  WHERE u.is_active = true
    AND u.deleted_at IS NULL
    AND u.birthday IS NOT NULL
    AND EXTRACT(MONTH FROM u.birthday) = EXTRACT(MONTH FROM v_today)
    AND EXTRACT(DAY   FROM u.birthday) = EXTRACT(DAY   FROM v_today)
    AND NOT EXISTS (
      SELECT 1 FROM public.notifications n
      WHERE n.user_id = u.id
        AND n.type = 'birthday'
        AND n.created_at::date = v_today
        AND n.metadata->>'event' = 'birthday'
    );

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  v_count := v_count + v_rows;

  -- Work anniversary notifications
  INSERT INTO public.notifications (user_id, title, body, type, metadata)
  SELECT
    u.id,
    'Work Anniversary!',
    'Congratulations on '
      || (EXTRACT(YEAR FROM v_today) - EXTRACT(YEAR FROM u.hire_date))::int
      || ' year(s) with the company!',
    'birthday',
    jsonb_build_object('event', 'anniversary', 'date', v_today)
  FROM public.users u
  WHERE u.is_active = true
    AND u.deleted_at IS NULL
    AND u.hire_date IS NOT NULL
    AND EXTRACT(MONTH FROM u.hire_date) = EXTRACT(MONTH FROM v_today)
    AND EXTRACT(DAY   FROM u.hire_date) = EXTRACT(DAY   FROM v_today)
    AND EXTRACT(YEAR  FROM u.hire_date) < EXTRACT(YEAR  FROM v_today)
    AND NOT EXISTS (
      SELECT 1 FROM public.notifications n
      WHERE n.user_id = u.id
        AND n.type = 'birthday'
        AND n.created_at::date = v_today
        AND n.metadata->>'event' = 'anniversary'
    );

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  v_count := v_count + v_rows;

  RETURN v_count;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.create_birthday_reminders FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.create_birthday_reminders FROM authenticated;
GRANT  EXECUTE ON FUNCTION public.create_birthday_reminders TO service_role;
