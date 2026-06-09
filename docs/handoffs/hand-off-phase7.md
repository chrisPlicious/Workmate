# Phase 7 Handoff — Onboarding Tracking
> Location: docs/handoffs/hand-off-phase7.md
> Status: ✅ PASS

Phase 7 delivers structured onboarding for new employees and a knowledge document store for HR Admins. New users receive an auto-assigned checklist via DB trigger. Employees complete tasks at /onboarding (progress bar, expandable cards, checkbox toggle, Required badges). HR Admins manage templates at /hr-admin/onboarding and upload company documents at /hr-admin/knowledge-base (private bucket, label filter, signed-URL download). A second DB trigger auto-assigns any new task to all existing active users — no manual re-assignment needed. Knowledge documents are stored only (no embeddings); the RAG pipeline is wired in Phase 9.

---

## Orchestrator Routing

```
Category:         Not declared in plan.md Phase 7 block → defaulted to New Feature (WARNING logged)
Schema changes:   Yes — onboarding_tasks, onboarding_progress, knowledge_documents tables + storage bucket
Agents invoked:   schema-guardian → implementer → test-writer → test-runner → impact-analyzer → docs-sync → doc-writer → unlock-checker
Agents skipped:   None
```

---

## Schema Guardian Report

```
Risk: 🟢 Low
New tables only: onboarding_tasks, onboarding_progress, knowledge_documents
Storage bucket: knowledge-documents (private) — inserted via migration
No existing table/function/trigger signatures modified
FK chain: onboarding_progress → users(id) + onboarding_tasks(id) — both valid
Two new SECURITY DEFINER triggers: assign_onboarding_tasks_on_new_user, assign_new_task_to_all_users
Both use ON CONFLICT DO NOTHING — idempotent
```

---

## Implementation

```
Implementer Report
Files Created:    supabase/migrations/20260603000000_phase7_onboarding.sql
                  src/types/onboarding.ts
                  src/lib/onboarding.ts
                  src/lib/knowledge.ts
                  src/pages/onboarding/OnboardingPage.tsx
                  src/pages/hr-admin/OnboardingManagementPage.tsx
                  src/pages/hr-admin/KnowledgeBasePage.tsx
Files Modified:   src/types/index.ts (added onboarding export)
                  src/router/index.tsx (3 new routes)
                  src/components/layout/Sidebar.tsx (3 nav items wired)
Tasks Completed:
  - Migration: onboarding_tasks, onboarding_progress, knowledge_documents tables + RLS + triggers + storage bucket
  - OnboardingPage: progress bar (aria-valuenow), expandable task cards, checkbox toggle, Required badge, empty state
  - OnboardingManagementPage: task template CRUD (create/edit/delete), Employee Progress tab, Re-assign button
  - KnowledgeBasePage: upload form (title, label, file), label filter chips, activate/deactivate, download, delete
  - lib/onboarding.ts: full CRUD + progress + HR admin overview
  - lib/knowledge.ts: upload (storage + metadata), toggle, delete, signed URL
Tasks Blocked:    None
Mockup Deviations:
  - No HR Admin task template management screen in mockup (only /onboarding employee view shown)
    → Built /hr-admin/onboarding as undocumented screen; function matches plan scope
  - No separate Onboarding Management sidebar item in mockup
    → Added "Onboarding Mgmt" for hr_admin+ per plan scope requirement
Notes:            Storage bucket created in migration — requires Supabase project with storage enabled.
                  Embeddings NOT wired; knowledge_documents row exists but no knowledge_chunks table yet (Phase 9).
```

---

## Downstream Impact

```
Impact Analyzer Report
Downstream Phases Checked: 8, 9, 10, 11
Phases Updated:   Phase 8 — onboarding completion rate query formula documented
                             (AVG of per-user completion_pct via idx_onboarding_progress_complete)
                  Phase 9 — knowledge_documents schema confirmed; storage bucket name + file_path
                             column + label enum documented for embedding pipeline
Decisions Logged: 3 (see project-state.md Key Decisions Log)
High-Impact Flags: None
docs/state/project-state.md: Key Decisions Log updated
```

---

## Docs Updated

| Doc | Update |
|---|---|
| `docs/living/API.md` | Onboarding & Knowledge Base section: REST endpoints, lib functions, DB triggers, storage bucket |
| `docs/living/FEATURES.md` | Onboarding Tracking + Knowledge Base feature entries |
| `docs/living/OPERATIONS.md` | Storage Buckets section: knowledge-documents bucket setup |
| `docs/living/BUSINESS_RULES.md` | Onboarding Tracking rules: auto-assign, completion, RLS, file constraints, embeddings deferral |
| `CHANGELOG.md` | Phase 7 entry prepended |
| `docs/planning/plan.md` | Phase 8 completion rate formula; Phase 9 knowledge_documents schema note |

---

## Execution Timing

| Run | Started | Finished | Duration |
|---|---|---|---|
| /Phase7 schema-guardian | 2026-06-03T07:45:57Z | 2026-06-03T07:46:32Z | 35s |
| /Phase7 implementer | 2026-06-03T07:46:32Z | 2026-06-03T07:50:39Z | 4m 7s |
| /Phase7 test-writer | 2026-06-03T07:50:39Z | 2026-06-03T07:51:42Z | 1m 3s |
| /Phase7 test-runner | 2026-06-03T07:51:42Z | 2026-06-03T07:52:28Z | 46s |
| /Phase7 impact-analyzer | 2026-06-03T07:52:28Z | 2026-06-03T07:53:23Z | 55s |
| /Phase7 docs-sync | 2026-06-03T07:53:23Z | 2026-06-03T07:59:27Z | 6m 4s |
| /Phase7 doc-writer | 2026-06-03T07:59:27Z | 2026-06-03T08:01:15Z | 1m 48s |
| /Phase7 unlock-checker | 2026-06-03T08:21:00Z | 2026-06-03T08:21:30Z | 30s | PASS |

---

## Manual Test Cases (M7)

> Require human validation on the Build page before passing the phase.

| ID | Test Case |
|---|---|
| M7-1 | Log in as employee → click "Onboarding" in sidebar → `/onboarding` loads. If no tasks exist: shows empty state. |
| M7-2 | Log in as HR Admin → go to `/hr-admin/onboarding` → click "New Task" → fill title "Upload ID Document", category "HR Compliance", order 0, required checked → click "Create Task" → task appears in list with Required badge. |
| M7-3 | Check employee account: after task creation, navigate to `/onboarding` → "Upload ID Document" appears in checklist (auto-assigned by trigger). |
| M7-4 | Employee clicks task card → description expands. Employee clicks checkbox → task marked complete, strikethrough appears, progress bar increments. Click again → task uncompleted, progress bar decrements. |
| M7-5 | Progress bar shows correct percentage (e.g. 1 of 3 = 33%) and aria-valuenow matches. |
| M7-6 | HR Admin → `/hr-admin/onboarding` → Employee Progress tab → employee row shows correct completion count and percentage. |
| M7-7 | HR Admin → `/hr-admin/knowledge-base` → click "Upload Document" → upload a PDF, title "Employee Handbook 2026", label "handbook" → document appears in list with handbook badge and file size. |
| M7-8 | Click visibility_off icon → document shows "Inactive" badge and grays out. Click visibility icon → document reactivates. |
| M7-9 | Click download icon → signed URL opens document in new tab. |
| M7-10 | RLS check: log in as employee B → cannot see employee A's onboarding_progress rows (verify via Supabase dashboard or test query). |

---

## Deferred / Manual Steps

| Item | Status | Notes |
|---|---|---|
| Storage enabled on Supabase project | Prereq | `knowledge-documents` bucket migration runs; verify storage is enabled in project settings |
| `birthday-reminders` cron (Phase 5 M5-10) | Deferred | Still not scheduled — carries over |
| SendGrid / PAYSLIP_WEBHOOK_SECRET (Phase 6) | Deferred | Still manual ops steps |

---

## Deviations Log

| Deviation | Type | Reason |
|---|---|---|
| Category field missing from Phase 7 plan block | Scope note | No `Category:` line in plan.md; defaulted to New Feature |
| HR Admin task management screen not in mockup | Design gap | Mockup only shows employee /onboarding view; HR admin management built as undocumented screen per plan scope |
| "Onboarding Mgmt" sidebar item not in mockup | Design addition | Required to navigate to /hr-admin/onboarding; no mockup equivalent |
