-- Phase 7 — Onboarding Tracking
-- Risk: 🟢 Low (new tables + trigger + storage bucket; no existing contracts modified)

-- ─────────────────────────────────────────
-- onboarding_tasks (global templates)
-- ─────────────────────────────────────────
CREATE TABLE public.onboarding_tasks (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  title       text        NOT NULL,
  description text,
  category    text,
  order_index integer     NOT NULL DEFAULT 0,
  is_required boolean     NOT NULL DEFAULT false,
  created_by  uuid        REFERENCES public.users(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_onboarding_tasks_order ON public.onboarding_tasks(order_index);

CREATE TRIGGER trg_onboarding_tasks_updated_at
  BEFORE UPDATE ON public.onboarding_tasks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ─────────────────────────────────────────
-- onboarding_progress (per-employee task tracking)
-- ─────────────────────────────────────────
CREATE TABLE public.onboarding_progress (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid        NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  task_id      uuid        NOT NULL REFERENCES public.onboarding_tasks(id) ON DELETE CASCADE,
  is_complete  boolean     NOT NULL DEFAULT false,
  completed_at timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, task_id)
);

CREATE INDEX idx_onboarding_progress_user    ON public.onboarding_progress(user_id);
CREATE INDEX idx_onboarding_progress_task    ON public.onboarding_progress(task_id);
CREATE INDEX idx_onboarding_progress_complete ON public.onboarding_progress(user_id, is_complete);

-- ─────────────────────────────────────────
-- knowledge_documents (file metadata; embeddings deferred to Phase 9)
-- ─────────────────────────────────────────
CREATE TABLE public.knowledge_documents (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  title       text        NOT NULL,
  label       text        NOT NULL DEFAULT 'policy'
    CHECK (label IN ('policy', 'onboarding', 'handbook', 'benefits')),
  file_path   text        NOT NULL,
  file_name   text        NOT NULL,
  file_size   integer,
  mime_type   text,
  is_active   boolean     NOT NULL DEFAULT true,
  created_by  uuid        REFERENCES public.users(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_knowledge_documents_label    ON public.knowledge_documents(label);
CREATE INDEX idx_knowledge_documents_active   ON public.knowledge_documents(is_active);

CREATE TRIGGER trg_knowledge_documents_updated_at
  BEFORE UPDATE ON public.knowledge_documents
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ─────────────────────────────────────────
-- Storage bucket for knowledge documents
-- ─────────────────────────────────────────
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'knowledge-documents',
  'knowledge-documents',
  false,
  52428800,
  ARRAY[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain'
  ]
)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS: authenticated users can read; hr_admin/super_admin can write
CREATE POLICY "knowledge_docs_storage_select"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'knowledge-documents');

CREATE POLICY "knowledge_docs_storage_insert"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'knowledge-documents'
    AND public.current_user_role() IN ('hr_admin', 'super_admin')
  );

CREATE POLICY "knowledge_docs_storage_delete"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'knowledge-documents'
    AND public.current_user_role() IN ('hr_admin', 'super_admin')
  );

-- ─────────────────────────────────────────
-- Row Level Security
-- ─────────────────────────────────────────
ALTER TABLE public.onboarding_tasks     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.onboarding_progress  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_documents  ENABLE ROW LEVEL SECURITY;

-- onboarding_tasks: all authenticated read; hr_admin/super_admin write
CREATE POLICY "onboarding_tasks_select" ON public.onboarding_tasks
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "onboarding_tasks_write" ON public.onboarding_tasks
  FOR ALL TO authenticated
  USING (public.current_user_role() IN ('hr_admin', 'super_admin'))
  WITH CHECK (public.current_user_role() IN ('hr_admin', 'super_admin'));

-- onboarding_progress: employee sees own; hr_admin/super_admin see all
CREATE POLICY "onboarding_progress_select" ON public.onboarding_progress
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.current_user_role() IN ('hr_admin', 'super_admin')
  );

-- employee marks own tasks complete
CREATE POLICY "onboarding_progress_update_own" ON public.onboarding_progress
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- hr_admin/super_admin can insert (assign tasks) and update any row
CREATE POLICY "onboarding_progress_write_admin" ON public.onboarding_progress
  FOR ALL TO authenticated
  USING (public.current_user_role() IN ('hr_admin', 'super_admin'))
  WITH CHECK (public.current_user_role() IN ('hr_admin', 'super_admin'));

-- knowledge_documents: all authenticated read active; hr_admin/super_admin write all
CREATE POLICY "knowledge_documents_select" ON public.knowledge_documents
  FOR SELECT TO authenticated
  USING (is_active = true OR public.current_user_role() IN ('hr_admin', 'super_admin'));

CREATE POLICY "knowledge_documents_write" ON public.knowledge_documents
  FOR ALL TO authenticated
  USING (public.current_user_role() IN ('hr_admin', 'super_admin'))
  WITH CHECK (public.current_user_role() IN ('hr_admin', 'super_admin'));

-- ─────────────────────────────────────────
-- assign_onboarding_tasks_on_new_user
-- Fires after INSERT on users.
-- Auto-assigns all current onboarding_tasks to every new user.
-- ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.assign_onboarding_tasks_on_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.onboarding_progress (user_id, task_id)
  SELECT NEW.id, t.id FROM public.onboarding_tasks t
  ON CONFLICT (user_id, task_id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_assign_onboarding_on_new_user
  AFTER INSERT ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.assign_onboarding_tasks_on_new_user();

-- ─────────────────────────────────────────
-- assign_onboarding_tasks_on_new_task
-- Fires after INSERT on onboarding_tasks.
-- Auto-assigns new task to all existing active users.
-- ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.assign_new_task_to_all_users()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.onboarding_progress (user_id, task_id)
  SELECT u.id, NEW.id FROM public.users u
  WHERE u.is_active = true AND u.deleted_at IS NULL
  ON CONFLICT (user_id, task_id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_assign_task_to_all_users
  AFTER INSERT ON public.onboarding_tasks
  FOR EACH ROW EXECUTE FUNCTION public.assign_new_task_to_all_users();
