-- Phase 2 — Employee Directory
-- Risk: 🟢 Low
-- Note: All user/department columns pre-exist in Phase 1 migration.
-- This migration adds: FTS index, avatars storage bucket, storage RLS policies.

-- ─────────────────────────────────────────
-- Full-text search index for directory
-- ─────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_users_search
  ON public.users USING gin(
    to_tsvector('simple',
      coalesce(full_name, '') || ' ' ||
      coalesce(email, '') || ' ' ||
      coalesce(position, '')
    )
  );

-- ─────────────────────────────────────────
-- Avatars storage bucket (2 MB limit, images only)
-- ─────────────────────────────────────────
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'avatars',
  'avatars',
  false,
  2097152,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- Any authenticated user can view avatars (needed for directory display)
CREATE POLICY "avatars_select" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'avatars');

-- User uploads own avatar; hr_admin/super_admin can upload for any user
-- Path convention: {user_id}/avatar.{ext}
CREATE POLICY "avatars_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.current_user_role() IN ('hr_admin', 'super_admin')
    )
  );

-- User updates own; hr_admin/super_admin update any
CREATE POLICY "avatars_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.current_user_role() IN ('hr_admin', 'super_admin')
    )
  );

-- User deletes own; hr_admin/super_admin delete any
CREATE POLICY "avatars_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.current_user_role() IN ('hr_admin', 'super_admin')
    )
  );
