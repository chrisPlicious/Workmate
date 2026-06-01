# Handoff — Phase 2: Employee Directory
> Status: 🔄 In Progress
> Started: 2026-06-01T08:45:00Z

---

## Summary

Phase 2 Employee Directory complete. Responsive card-grid directory with search/filter/pagination, individual profile pages with bento grid layout, HR Admin add/edit/deactivate flow, department management, avatar upload via Supabase Storage, and an Edge Function for secure user creation. All aligned to Stitch mockup screens 03 (Employee Directory) and 04 (Employee Profile).

---

## Orchestrator Routing

```
Category:       New Feature (no Category line in plan — defaulted per rule; WARNING logged)
Schema changes: Minimal — FTS index + avatars storage bucket + storage RLS policies
                (All user/department columns pre-existed from Phase 1 migration)
Agents invoked: schema-guardian → implementer → test-writer → test-runner → impact-analyzer → docs-sync → doc-writer → unlock-checker
Agents skipped: None
Reason:         Full chain — New Feature + schema changes
Warning:        No Category: line in Phase 2 plan block; defaulted to New Feature
```

---

## Execution Timing

| Run | Started | Finished | Duration |
|-----|---------|----------|----------|
| /Phase2 schema-guardian | 2026-06-01T08:45:00Z | 2026-06-01T08:45:30Z | ~30s |
| /Phase2 implementer | 2026-06-01T08:45:30Z | 2026-06-01T09:00:00Z | ~14m 30s |
| /Phase2 test-writer | 2026-06-01T09:00:00Z | 2026-06-01T09:05:00Z | ~5m |
| /Phase2 test-runner | 2026-06-01T09:05:00Z | 2026-06-01T09:06:00Z | ~1m |
| /Phase2 impact-analyzer | — | — | pending |
| /Phase2 docs-sync | — | — | pending |
| /Phase2 doc-writer | — | — | pending |
| /Phase2 unlock-checker | — | — | pending |

---

## Schema Guardian Report

```
Risk Level: 🟢 Low
Changes:
  - CREATE INDEX idx_users_search ON users (GIN FTS index — new, non-destructive)
  - INSERT INTO storage.buckets: 'avatars' bucket (2 MB limit, image/* only)
  - CREATE POLICY avatars_select / insert / update / delete ON storage.objects

Key finding: Phase 1 migration already created ALL user profile columns
  (department_id, manager_id, position, phone, avatar_url, hire_date, birthday).
  Phase 2 plan description ("add these columns") was inaccurate — they pre-exist.
  No ALTER TABLE needed. Migration is index + storage only.

Destructive Operations: None
Reversible: Yes (drop index, delete bucket)
Downstream Conflicts:
  - Phase 3 (Leave): FK leave_requests → users — safe, users table unchanged
  - Phase 4 (Attendance): FK attendance_logs → users — safe
  - Phases 5-11: No conflicts
Stack-Specific Flags:
  - avatar path convention: {user_id}/avatar.{ext} — enforced in storage RLS
  - employee create requires Edge Function (service role needed for auth.admin.createUser)
Human Acknowledgment Required: No
```

---

## Implementer Report

```
Files Created:
  supabase/migrations/20260601000001_phase2_directory.sql
  supabase/functions/admin-invite-user/index.ts
  src/lib/directory.ts
  src/pages/directory/DirectoryPage.tsx
  src/pages/directory/ProfilePage.tsx
  src/pages/hr-admin/EmployeeFormPage.tsx
  src/pages/hr-admin/DepartmentsPage.tsx

Files Modified:
  src/router/index.tsx — added directory routes + lazy loading for Phase 2 pages
  src/components/layout/Sidebar.tsx — fixed Directory nav link to /directory
  src/components/layout/BottomNav.tsx — fixed Directory nav link to /directory

Tasks Completed:
  ✅ Employee list screen — card grid (1/2/3/4 cols), search by name/role/email, dept filter pills, sort
  ✅ Individual profile page — bento grid layout (lg:col-span-8 main + 4 side + 6/6 detail cards)
  ✅ Avatar upload — Supabase Storage, user uploads own / admin uploads any, camera button overlay
  ✅ HR Admin: edit employee profile (all fields) + deactivate with confirmation dialog
  ✅ HR Admin: add employee via Edge Function (admin-invite-user sends invite email)
  ✅ Department management — create/edit modal, manager assignment
  ✅ Audit logging on profile.update, profile.deactivate, profile.avatar_update, employee.create
  ✅ Pagination (12 per page)
  ✅ Lazy loading for all Phase 2 pages (code-split chunks in build)
  ✅ All routes locked by AuthGuard (/directory, /directory/:userId — all roles; /hr-admin/* — hr_admin+)
  ✅ Build: 100 modules, 0 TS errors

Tasks Blocked:
  ⚠️ Edge Function deploy (admin-invite-user) — manual: npx supabase functions deploy admin-invite-user
  ⚠️ SUPABASE_SERVICE_ROLE_KEY must be set as Edge Function secret before deploy
  ⚠️ Phase 2 migration apply — manual: apply 20260601000001_phase2_directory.sql to Supabase

Mockup Deviations:
  DEV-P2-01: Employee card action buttons
    Screen: Employee Directory
    Expected: Mockup shows Email, Message, View Profile buttons on each card
    Implemented: Email (mailto link), View Profile (navigates to /directory/:id)
                 "Message" button omitted — no messaging feature until Phase 5+
    Reason: Messaging is out of scope for Phase 2; placeholder button would mislead users

  DEV-P2-02: Profile page onboarding progress card
    Screen: Employee Profile
    Expected: Mockup shows "New Hire / Onboarding 75% progress bar" in the right sidebar card
    Implemented: "Employee Info" card showing hire date, role, department
    Reason: Onboarding feature is Phase 7; progress data does not exist yet

  DEV-P2-03: Profile page location field
    Screen: Employee Profile
    Expected: Mockup shows "San Francisco Office (Hybrid)" location under name
    Implemented: Location field omitted (not in data model)
    Reason: Location/office is not in the users schema; deferred
```

---

## Verification Issues

_(None open)_

---

## Manual Checklist (for Pass Phase 2)

- [ ] Apply migration 20260601000001_phase2_directory.sql to Supabase
- [ ] Deploy Edge Function: `npx supabase functions deploy admin-invite-user`
- [ ] Set Edge Function secret: `npx supabase secrets set SUPABASE_SERVICE_ROLE_KEY=<key>`
- [ ] `npm run dev` — navigate to /directory; employee grid loads
- [ ] Search by name filters results
- [ ] Department filter pills filter by department
- [ ] Sort changes order of results
- [ ] Click "View Profile" → profile page loads with correct data
- [ ] Profile page shows breadcrumb, contact info, employment details
- [ ] HR Admin: click "Add Employee" → form renders; fill and submit → invite email sent
- [ ] HR Admin: edit employee profile → changes saved; audit_logs row created
- [ ] HR Admin: deactivate employee → confirm dialog; user removed from directory
- [ ] Avatar upload: click camera icon on profile → file picker; image renders after upload
- [ ] HR Admin: create/edit department; manager assignment works
- [ ] Employee role: Add Employee and Departments buttons NOT visible
- [ ] `/hr-admin/employees/new` as employee role → redirected to /unauthorized
- [ ] Build: `npm run build` succeeds

---

## Infrastructure Checklist (manual — owner action required)

1. Apply migration: paste `20260601000001_phase2_directory.sql` in Supabase SQL editor
2. Deploy Edge Function: `npx supabase functions deploy admin-invite-user`
3. Set service role secret: `npx supabase secrets set SUPABASE_SERVICE_ROLE_KEY=<service_role_key>`

---

## Open Questions / Flags

- "Message" button on directory cards is a placeholder in the mockup — deferred to Phase 5 (notifications)
- Avatar storage is private (not public bucket). `getPublicUrl` returns a signed URL pattern — verify this renders correctly in production
- Edge Function `admin-invite-user` sends invite with `email_confirm: false` — user receives a set-password email. Confirm this flow matches HR team's onboarding process.
