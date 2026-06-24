-- Migration: security_hardening
-- Security review remediation (2026-06-23).
-- Covers:
--   1. CRITICAL — block privilege escalation via self-update on public.users
--   2. MEDIUM   — allocate_leave_credits SECURITY DEFINER RPC (restore RLS backstop)
--   3. MEDIUM   — document the public.calendar table + RLS (was created out-of-band)
--   4. LOW      — password_reset_attempts table for rate limiting the public reset endpoint

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. CRITICAL — guard privileged columns on self-update
--
-- RLS "users_update_own" authorizes the ROW (id = auth.uid()) but not the COLUMNS.
-- Without a column guard, any authenticated user could
--   UPDATE public.users SET role = 'super_admin' WHERE id = auth.uid()
-- and escalate privileges. This BEFORE UPDATE trigger pins privilege/scoping/
-- lifecycle columns for non-admin callers.
--
-- Bypass conditions (trusted contexts that legitimately change these columns):
--   • auth.uid() IS NULL  → service-role / system call (edge functions, triggers).
--     The anon client can never reach here for another user: RLS already blocks
--     any UPDATE where id <> auth.uid() and the caller is not an admin.
--   • current_user_role() IN ('hr_admin','super_admin') → admin via the app.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.guard_user_self_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Trusted contexts may change anything.
  IF auth.uid() IS NULL
     OR public.current_user_role() IN ('hr_admin', 'super_admin') THEN
    RETURN NEW;
  END IF;

  -- Non-admin self-update: silently revert privilege/scoping/lifecycle columns.
  IF NEW.role          IS DISTINCT FROM OLD.role          THEN NEW.role          := OLD.role;          END IF;
  IF NEW.manager_id    IS DISTINCT FROM OLD.manager_id    THEN NEW.manager_id    := OLD.manager_id;    END IF;
  IF NEW.department_id IS DISTINCT FROM OLD.department_id THEN NEW.department_id := OLD.department_id; END IF;
  IF NEW.is_active     IS DISTINCT FROM OLD.is_active     THEN NEW.is_active     := OLD.is_active;     END IF;
  IF NEW.deleted_at    IS DISTINCT FROM OLD.deleted_at    THEN NEW.deleted_at    := OLD.deleted_at;    END IF;
  IF NEW.email         IS DISTINCT FROM OLD.email         THEN NEW.email         := OLD.email;         END IF;
  IF NEW.hire_date     IS DISTINCT FROM OLD.hire_date     THEN NEW.hire_date     := OLD.hire_date;     END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_users_guard_self_update ON public.users;
CREATE TRIGGER trg_users_guard_self_update
  BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.guard_user_self_update();

-- This is a trigger function; it must never be callable directly as an RPC.
-- (Triggers still fire regardless — EXECUTE grants only govern direct calls.)
REVOKE EXECUTE ON FUNCTION public.guard_user_self_update() FROM PUBLIC, anon, authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. MEDIUM — allocate_leave_credits via SECURITY DEFINER RPC
--
-- Previously ai-confirm-action upserted leave_balances with the SERVICE ROLE
-- client, bypassing the leave_balances_write RLS policy. This RPC restores the
-- DB-level authorization backstop (mirrors submit_leave_request_for_employee).
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.allocate_leave_credits(
  p_target_user_id uuid,
  p_leave_type_id  uuid,
  p_year           integer,
  p_entitled_hours numeric
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_role text;
  v_id          uuid;
BEGIN
  v_caller_role := public.current_user_role();
  IF v_caller_role NOT IN ('hr_admin', 'super_admin') THEN
    RAISE EXCEPTION 'Only HR admins can allocate leave credits';
  END IF;

  INSERT INTO public.leave_balances (user_id, leave_type_id, year, entitled_hours)
  VALUES (p_target_user_id, p_leave_type_id, p_year, p_entitled_hours)
  ON CONFLICT (user_id, leave_type_id, year)
  DO UPDATE SET entitled_hours = EXCLUDED.entitled_hours
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

-- Signed-in HR only — strip the default PUBLIC/anon execute grant.
REVOKE EXECUTE ON FUNCTION public.allocate_leave_credits(uuid, uuid, integer, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.allocate_leave_credits TO authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. MEDIUM — reconcile public.calendar (schema drift)
--
-- The client (src/lib/calendar.ts) reads/writes public.calendar, but no
-- committed migration created it; it was added out-of-band. The live table is
-- correctly RLS-protected — this block makes it reproducible from source and
-- normalizes the policy names (live policies were mis-named holidays_*).
-- Idempotent: safe on both the existing DB and a fresh rebuild.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.calendar (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  holiday_date date    NOT NULL,
  name         text    NOT NULL,
  is_recurring boolean NOT NULL DEFAULT false,
  event_type   text    NOT NULL DEFAULT 'legal_holiday',
  description  text,
  is_tentative boolean NOT NULL DEFAULT false
);

ALTER TABLE public.calendar ENABLE ROW LEVEL SECURITY;

-- Drop any prior policies (including the mis-named holidays_* ones on this table).
DROP POLICY IF EXISTS "holidays_select"  ON public.calendar;
DROP POLICY IF EXISTS "holidays_write"   ON public.calendar;
DROP POLICY IF EXISTS "calendar_select"  ON public.calendar;
DROP POLICY IF EXISTS "calendar_write"   ON public.calendar;

CREATE POLICY "calendar_select" ON public.calendar
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "calendar_write" ON public.calendar
  FOR ALL TO authenticated
  USING (public.current_user_role() IN ('hr_admin', 'super_admin'))
  WITH CHECK (public.current_user_role() IN ('hr_admin', 'super_admin'));

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. LOW — rate-limit store for the public password-reset endpoint
--
-- RLS enabled with NO policies → reachable only by the service-role client
-- (which the request-password-reset Edge Function uses). Authenticated/anon
-- clients have no access.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.password_reset_attempts (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email      text NOT NULL,
  ip         text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_prr_email_ts ON public.password_reset_attempts(email, created_at DESC);

ALTER TABLE public.password_reset_attempts ENABLE ROW LEVEL SECURITY;
