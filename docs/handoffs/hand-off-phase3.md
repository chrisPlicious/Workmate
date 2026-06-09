# Phase 3 Handoff — Leave Management
> Location: docs/handoffs/hand-off-phase3.md
> Generated: 2026-06-02T03:05:01Z
> Status: AWAITING HUMAN VALIDATION

---

## Summary

Phase 3 delivered the full Leave Management module for MyHR. Employees can apply for leave (type, date range, half-day, reason), view their balances and request history, and cancel pending requests. Managers and HR Admins can approve or reject requests with a comment via a review modal. HR Admins can configure leave types (name, max hours/year, paid/unpaid, half-day policy, attachment requirement). The schema uses **hours** (not days) to match the company's legacy HR system — Emergency 22h, Sick 36h, Vacation 73h per year. Approval is concurrency-safe via row-locking to prevent overdraw.

---

## Orchestrator Routing

```
Category:       New Feature (no Category: line in plan — defaulted per rule; WARNING logged)
Schema changes: Yes — leave_types, holidays, leave_requests, leave_balances tables + RPC functions
Agents invoked: schema-guardian → implementer → test-writer → test-runner → impact-analyzer → docs-sync → doc-writer → unlock-checker
Agents skipped: None
Reason:         Full chain — New Feature + schema changes
Warning:        No Category: line in Phase 3 plan block; defaulted to New Feature
```

---

## Agents Executed

| # | Agent | Outcome | Notes |
|---|---|---|---|
| 1 | schema-guardian | 🟢 Low Risk | 4 new tables only; no existing data touched; unit changed to hours |
| 2 | implementer | Completed | 7 files created, 4 modified; build 0 TS errors |
| 3 | test-writer | Completed | 22 tests written across 6 describe blocks |
| 4 | test-runner | Pass | Lint ✅ Build ✅ 40/40 tests pass (22 new + 18 existing) |
| 5 | impact-analyzer | Completed | Phase 8 dashboard hour-unit flag logged; Phase 10 RPC contract noted |
| 6 | docs-sync | Completed | BUSINESS_RULES, API, ARCHITECTURE, FEATURES, CHANGELOG updated |
| 7 | doc-writer | Completed | This document |
| 8 | unlock-checker | Pending | Awaiting: Pass Phase 3 |
| — | meta-agent | Not invoked | No uncovered situations |

---

## Schema Changes

Risk Level: 🟢 Low

Changes applied (migration: `20260602000000_phase3_leave.sql`):
- `CREATE TABLE leave_types` — id, name, max_hours_per_year (numeric 7,3), is_paid, allows_half_day, requires_attachment, is_active
- `CREATE TABLE holidays` — id, holiday_date (UNIQUE), name, is_recurring
- `CREATE TABLE leave_requests` — id, user_id, leave_type_id, start_date, end_date, hours_requested, is_half_day, reason, attachment_url, status (pending|approved|rejected|cancelled), reviewer_comment, reviewed_by, reviewed_at
- `CREATE TABLE leave_balances` — id, user_id, leave_type_id, year, entitled_hours, used_hours, pending_hours. UNIQUE(user,type,year). CHECK(used+pending≤entitled)
- `CREATE FUNCTION calculate_leave_hours()` — stable, counts Mon–Fri business hours excl. holidays
- `CREATE FUNCTION submit_leave_request()` — SECURITY DEFINER; validates + inserts + increments pending (row lock)
- `CREATE FUNCTION approve_leave_request()` — SECURITY DEFINER; row lock re-checks balance before commit
- `CREATE FUNCTION reject_leave_request()` — SECURITY DEFINER; restores pending hours
- `CREATE FUNCTION cancel_leave_request()` — SECURITY DEFINER; employee cancels own pending
- RLS policies on all 4 tables (employee own, manager direct reports, hr_admin/super_admin all)
- Seed: 3 leave types (Emergency 22h, Sick 36h, Vacation 73h), 15 PH public holidays 2026

Reversible: Yes (drop tables + functions; seed data replaceable via data edit)

Downstream Conflicts:
- Phase 4 (Attendance): `attendance_logs.status = 'on_leave'` — safe; reads from approved leave_requests by date
- Phase 5 (Notifications): leave events (submit/approve/reject) are notification triggers — schema compatible
- Phase 8 (Dashboards): leave balance aggregates use `leave_balances` table — safe
- Phase 10 (AI): `submit_leave_request` RPC is the tool-call contract — stable

Human Acknowledgment: Not required (🟢 Low risk)

---

## Implementation

Files Created:
- `supabase/migrations/20260602000000_phase3_leave.sql`
- `src/types/leave.ts`
- `src/lib/leave.ts`
- `src/pages/leave/LeaveHistoryPage.tsx`
- `src/pages/leave/LeaveApplicationPage.tsx`
- `src/pages/leave/LeaveApprovalsPage.tsx`
- `src/pages/hr-admin/LeaveTypesPage.tsx`
- `src/tests/leave/leave.test.tsx`
- `CHANGELOG.md`

Files Modified:
- `src/types/index.ts` — re-exports leave types
- `src/router/index.tsx` — added /leave, /leave/apply, /leave/approvals, /hr-admin/leave-types routes
- `src/components/layout/Sidebar.tsx` — Leave nav link wired to /leave (was placeholder)
- `src/pages/employee/DashboardPage.tsx` — "Apply leave" quick action navigates to /leave/apply

Tasks Completed:
- HR Admin: configure leave types (name, max hours, paid/unpaid, half-day policy, attachment requirement)
- Employee: apply for leave with live hours preview and balance sidebar
- System: calculate business hours (Mon–Fri, excl. PH public holidays); check balance; prevent overlapping requests
- Half-day support (4h, same-day only, per leave type configuration)
- Manager/HR: approve or reject with comment via review modal
- Employee: view leave history table, remaining balances per type, cancel pending requests
- Audit logging on all submit/approve/reject/cancel actions
- RLS: employee own, manager direct reports, hr_admin/super_admin all
- Concurrency-safe approval with row lock + CHECK constraint

Tasks Blocked:
- Balance entitlement setup: HR Admin must upsert `leave_balances` rows for each employee × leave type × year before employees can submit requests. No UI for bulk balance setup — single-user upsert function available in lib but no admin screen built (deferred).
- Attachment upload UI: `requires_attachment` flag on leave types is validated by the field label only; actual file upload deferred (backend hook ready in `attachment_url` column).
- Leave calendar (team view for managers): deferred — plan scope noted as "Phase 3" but deprioritized in favor of the core request/approval flow. Will revisit in Phase 8 (Dashboards).

---

## Test Results

| Type | Total | Passed | Failed | Skipped |
|---|---|---|---|---|
| Unit (calculateLeaveHours) | 6 | 6 | 0 | 0 |
| Unit (LeaveHistoryPage) | 4 | 4 | 0 | 0 |
| Unit (LeaveApplicationPage) | 3 | 3 | 0 | 0 |
| Unit (LeaveApprovalsPage) | 4 | 4 | 0 | 0 |
| Unit (LeaveTypesPage) | 4 | 4 | 0 | 0 |
| Regression (Phase 1+2) | 18 | 18 | 0 | 0 |

Failed tests: None

Skipped tests: None

Test files: `src/tests/leave/leave.test.tsx` — 22 tests, all passed
Run: 2026-06-02T03:04:22Z — Duration: 9.31s

---

## Downstream Impact

Phases updated by impact-analyzer:
- None (plan.md phase blocks unchanged — changes are data/config, not structural)

High-impact flags:
- **Balance unit is hours** — Phase 8 dashboards must display hours, not days. "On leave today" metric counts approved `leave_requests` where today falls in `start_date..end_date` (not balance arithmetic).
- **Phase 10 AI tool-call contract** — `submit_leave_request` RPC signature is fixed. AI tool definition must match `(p_leave_type_id, p_start_date, p_end_date, p_is_half_day, p_reason, p_attachment_url)`.
- **No bulk balance setup UI** — HR Admin must populate `leave_balances` rows manually or via Supabase dashboard before employees can submit leave. Consider adding a balance management screen in Phase 8.

---

## Documentation Updated

- `docs/living/BUSINESS_RULES.md`: Leave management rules section written
- `docs/living/API.md`: Leave RPC functions and client lib documented
- `docs/living/ARCHITECTURE.md`: Schema migration history row added; leave tables added to data model; key design decisions added
- `docs/living/FEATURES.md`: Leave Management feature entry added
- `docs/living/PRD.md`: No changes
- `docs/living/OPERATIONS.md`: No changes
- `CHANGELOG.md`: Phase 3 entry added (file created)

---

## Deviations & Changes

| Item | Category | Reason |
|---|---|---|
| Leave unit changed to hours (not days) | Scope change | Company legacy system uses hours; confirmed by user-provided reference image (Emergency 22h, Sick 36h, Vacation 73h) |
| Leave calendar (team view for managers) deferred | Scope change | Core request/approval flow prioritized; calendar is additive and fits better in Phase 8 dashboards |
| Bulk balance entitlement setup UI not built | Scope change | HR can set balances via Supabase dashboard for now; UI deferred to keep phase scope bounded |
| Attachment file upload UI not built | Scope change | Column + flag exist; actual upload UI deferred; `requires_attachment` only enforces field label at UI level |

---

## Manual Test Cases

> Require human validation on the Build page before passing the phase.

| ID | What to verify |
|---|---|
| M3-1 | Apply Phase 3 migration: run `20260602000000_phase3_leave.sql` against Supabase → all 4 tables and RPC functions created. |
| M3-2 | Seed leave balances: via Supabase dashboard, insert at least one `leave_balances` row for a test employee (e.g. user_id=X, leave_type_id=vacation_leave_id, year=2026, entitled_hours=73, used_hours=0, pending_hours=0). |
| M3-3 | Navigate to `/leave` as employee → balance cards show entitled/used/pending/remaining columns in hours. |
| M3-4 | Click "Apply for Leave" → form opens at `/leave/apply`; leave type dropdown populated; balance sidebar updates on type select. |
| M3-5 | Select a leave type, pick start/end dates → hours preview banner shows calculated hours (Mon–Fri only). |
| M3-6 | Submit a leave request with 0 remaining balance → error message "Insufficient leave balance. Available: 0 hours". |
| M3-7 | Submit a valid leave request → request appears in history table with status "Pending"; pending_hours incremented in balance card. |
| M3-8 | Submit overlapping dates for same user → error message "Overlapping leave request exists". |
| M3-9 | Submit a single-day request with half-day checked → hours_requested = 4; balance deducts 4h pending. |
| M3-10 | As manager: navigate to `/leave/approvals` → pending requests from direct reports appear. |
| M3-11 | Click "Review" on a request → modal shows employee name, leave type, dates, hours, reason. |
| M3-12 | Click "Approve" → request status changes to "Approved"; used_hours incremented; pending_hours decremented in employee balance. |
| M3-13 | Click "Reject" with comment → request status "Rejected"; pending_hours restored; reviewer_comment visible. |
| M3-14 | As employee: click "Cancel" on a pending request → confirm dialog; status changes to "Cancelled"; pending_hours restored. |
| M3-15 | Employee role: navigate to `/leave/approvals` → "Access denied." shown. |
| M3-16 | As hr_admin: navigate to `/hr-admin/leave-types` → 3 seeded types (Emergency, Sick, Vacation) with hours and flags. |
| M3-17 | HR Admin: click "Add Type" → modal opens; fill name + hours → save → new type appears in list. |
| M3-18 | HR Admin: click "Edit" on Vacation Leave → modal pre-filled; update max hours → save → row reflects new value. |
| M3-19 | HR Admin: click "Deactivate" on a type → is_active toggles; type disappears from employee leave type dropdown. |
| M3-20 | Employee role: `/hr-admin/leave-types` → "Access denied." shown. |
| M3-21 | `npm run build` → 0 TS errors; leave chunks appear (LeaveHistoryPage, LeaveApplicationPage, LeaveApprovalsPage, LeaveTypesPage). |
| M3-22 | Public holiday exclusion: submit leave spanning Philippine Independence Day (2026-06-12, Friday) → hours count excludes that day (e.g. Mon–Fri spanning that week = 32h not 40h). |

---

## Bugs Found During Manual Validation

> Updated: Phase 3 — human validation session 2026-06-02

| ID | Test | Bug | Fix | File |
|---|---|---|---|---|
| V3-1 | M3-8 | `PostgrestError` not `instanceof Error` → all RPC errors showed "Submission failed" instead of actual message | Added `throwPg()` helper; all `throw error` → `throw new Error(error.message)` | `src/lib/leave.ts` |
| V3-2 | M3-10 | Sidebar "Approvals" linked to `/manager/dashboard` (Phase 1 placeholder) — no `/leave/approvals` nav for managers | Updated label to "Leave Approvals", route to `/leave/approvals` | `src/components/layout/Sidebar.tsx` |
| V3-3 | M3-17 | No "Leave Types" nav link for hr_admin — had to type URL manually | Added `Leave Types` nav item → `/hr-admin/leave-types`, minRole: hr_admin | `src/components/layout/Sidebar.tsx` |

All 22 manual test cases: ✅ PASS

---

## Phase Status

unlock-checker result: ✅ PASS — 2026-06-02T03:52:00Z
Human sign-off: msmatuguina@n-pax.com — "Pass Phase 3. all manual checklist done. all pass."

Blockers resolved:
- ✅ Migration `20260602000000_phase3_leave.sql` applied to Supabase
- ✅ Leave balances seeded for all 5 users × 3 leave types × 2026
- ✅ 3 bugs found and fixed during validation (V3-1, V3-2, V3-3)

---

## Execution Timing

| Run | Started | Finished | Duration |
|---|---|---|---|
| /Phase3 schema-guardian | 2026-06-02T02:42:21Z | 2026-06-02T02:42:21Z | ~0s (inline) |
| /Phase3 implementer | 2026-06-02T02:42:21Z | 2026-06-02T02:52:27Z | ~10m 6s |
| /Phase3 test-writer | 2026-06-02T02:52:27Z | 2026-06-02T02:55:00Z | ~2m 33s |
| /Phase3 test-runner | 2026-06-02T02:55:00Z | 2026-06-02T03:05:01Z | ~10m 1s (incl. 3 fix rounds) |
| /Phase3 impact-analyzer | 2026-06-02T03:05:01Z | 2026-06-02T03:05:30Z | ~29s (inline) |
| /Phase3 docs-sync | 2026-06-02T03:05:30Z | 2026-06-02T03:08:00Z | ~2m 30s |
| /Phase3 doc-writer | 2026-06-02T03:08:00Z | 2026-06-02T03:10:00Z | ~2m |
| /Phase3 unlock-checker | 2026-06-02T03:52:00Z | 2026-06-02T03:52:00Z | ~0s (inline) |
