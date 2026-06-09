-- Phase 1 — Foundation, Auth, Audit & App Shell
-- Risk: Low (greenfield, new tables only)

-- ─────────────────────────────────────────
-- Enums
-- ─────────────────────────────────────────
CREATE TYPE public.user_role AS ENUM ('employee', 'manager', 'hr_admin', 'super_admin');
CREATE TYPE public.audit_source AS ENUM ('web', 'ai_assistant', 'system');

-- ─────────────────────────────────────────
-- departments (no manager FK yet — circular dep)
-- ─────────────────────────────────────────
CREATE TABLE public.departments (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  manager_id  uuid,           -- FK added below after users exists
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- ─────────────────────────────────────────
-- users (mirrors auth.users, single source of truth for profiles)
-- ─────────────────────────────────────────
CREATE TABLE public.users (
  id                      uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email                   text NOT NULL UNIQUE,
  full_name               text NOT NULL DEFAULT '',
  role                    public.user_role NOT NULL DEFAULT 'employee',
  department_id           uuid REFERENCES public.departments(id) ON DELETE SET NULL,
  manager_id              uuid REFERENCES public.users(id) ON DELETE SET NULL,
  position                text,
  phone                   text,
  avatar_url              text,
  hire_date               date,
  birthday                date,
  is_active               boolean NOT NULL DEFAULT true,
  deleted_at              timestamptz,
  web_push_subscription   jsonb,
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now()
);

-- Now add the departments → users FK
ALTER TABLE public.departments
  ADD CONSTRAINT fk_departments_manager
  FOREIGN KEY (manager_id) REFERENCES public.users(id) ON DELETE SET NULL;

-- ─────────────────────────────────────────
-- audit_logs (append-only)
-- ─────────────────────────────────────────
CREATE TABLE public.audit_logs (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id     uuid REFERENCES public.users(id) ON DELETE SET NULL,
  action       text NOT NULL,
  entity_type  text NOT NULL,
  entity_id    uuid,
  before       jsonb,
  after        jsonb,
  source       public.audit_source NOT NULL DEFAULT 'web',
  ip           text,
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- ─────────────────────────────────────────
-- company_settings (singleton — one row, fixed id)
-- ─────────────────────────────────────────
CREATE TABLE public.company_settings (
  id                             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  timezone                       text NOT NULL DEFAULT 'Asia/Manila',
  attendance_cutoff_time         time NOT NULL DEFAULT '09:00:00',
  gps_required                   boolean NOT NULL DEFAULT false,
  email_provider_config          jsonb,
  payslip_sender_allowlist       text[] NOT NULL DEFAULT '{}',
  ai_rate_limit_per_user_per_day integer NOT NULL DEFAULT 50,
  updated_at                     timestamptz NOT NULL DEFAULT now()
);

-- Seed the singleton
INSERT INTO public.company_settings (timezone, attendance_cutoff_time, gps_required)
VALUES ('Asia/Manila', '09:00:00', false);

-- ─────────────────────────────────────────
-- Indexes
-- ─────────────────────────────────────────
CREATE INDEX idx_users_role        ON public.users(role);
CREATE INDEX idx_users_department  ON public.users(department_id);
CREATE INDEX idx_users_is_active   ON public.users(is_active);
CREATE INDEX idx_audit_logs_actor  ON public.audit_logs(actor_id);
CREATE INDEX idx_audit_logs_entity ON public.audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_logs_ts     ON public.audit_logs(created_at DESC);

-- ─────────────────────────────────────────
-- updated_at auto-trigger
-- ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_departments_updated_at
  BEFORE UPDATE ON public.departments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_company_settings_updated_at
  BEFORE UPDATE ON public.company_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ─────────────────────────────────────────
-- Auto-create public.users row on auth signup
-- ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.users (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    COALESCE(
      (NEW.raw_user_meta_data->>'role')::public.user_role,
      'employee'
    )
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ─────────────────────────────────────────
-- Helper: current user's role (used in RLS)
-- ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role::text FROM public.users
  WHERE id = auth.uid() AND is_active = true
  LIMIT 1
$$;

-- ─────────────────────────────────────────
-- write_audit — callable by authenticated users
-- ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.write_audit(
  p_action      text,
  p_entity_type text,
  p_entity_id   uuid,
  p_before      jsonb DEFAULT NULL,
  p_after       jsonb DEFAULT NULL,
  p_source      text DEFAULT 'web'
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, before, after, source)
  VALUES (
    auth.uid(),
    p_action,
    p_entity_type,
    p_entity_id,
    p_before,
    p_after,
    p_source::public.audit_source
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.write_audit TO authenticated;

-- ─────────────────────────────────────────
-- Row Level Security
-- ─────────────────────────────────────────
ALTER TABLE public.users           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_settings ENABLE ROW LEVEL SECURITY;

-- users: read active users (directory) + own full row
CREATE POLICY "users_select" ON public.users
  FOR SELECT TO authenticated
  USING (
    (is_active = true AND deleted_at IS NULL)
    OR id = auth.uid()
    OR current_user_role() IN ('hr_admin', 'super_admin')
  );

-- users: employees update own row only
CREATE POLICY "users_update_own" ON public.users
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- users: hr_admin/super_admin update any row
CREATE POLICY "users_update_admin" ON public.users
  FOR UPDATE TO authenticated
  USING (current_user_role() IN ('hr_admin', 'super_admin'))
  WITH CHECK (current_user_role() IN ('hr_admin', 'super_admin'));

-- departments: all authenticated can read
CREATE POLICY "departments_select" ON public.departments
  FOR SELECT TO authenticated
  USING (true);

-- departments: hr_admin/super_admin can write
CREATE POLICY "departments_write" ON public.departments
  FOR ALL TO authenticated
  USING (current_user_role() IN ('hr_admin', 'super_admin'))
  WITH CHECK (current_user_role() IN ('hr_admin', 'super_admin'));

-- audit_logs: super_admin reads all; no direct insert from client
CREATE POLICY "audit_logs_select_super_admin" ON public.audit_logs
  FOR SELECT TO authenticated
  USING (current_user_role() = 'super_admin');

-- company_settings: all authenticated can read
CREATE POLICY "company_settings_select" ON public.company_settings
  FOR SELECT TO authenticated
  USING (true);

-- company_settings: super_admin can update
CREATE POLICY "company_settings_update" ON public.company_settings
  FOR UPDATE TO authenticated
  USING (current_user_role() = 'super_admin')
  WITH CHECK (current_user_role() = 'super_admin');
