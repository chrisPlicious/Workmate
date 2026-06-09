# Phase 8 Handoff — Dashboards & Reports
> Location: docs/handoffs/hand-off-phase8.md
> Status: ✅ PASS

## unlock-checker

```
Result:       PASS
Checked:      2026-06-05
Manual Tests: 8/8 validated by human
Conditions:   All met — handoff complete, 26/26 tests pass, no blockers
```

Phase 8 delivers live HR Admin and Manager dashboards plus exportable CSV reports. HR Admins see 5 org-wide metric cards (headcount, on-leave today, pending approvals, attendance rate, onboarding completion %) powered by a new `get-dashboard-metrics` Edge Function that uses service-role for RLS-bypassing aggregation. Managers see a team dashboard with a pending leave queue, team attendance today, and a 14-day leave calendar — all scoped to direct reports via RLS. A new Leave Report page at `/hr-admin/leave-report` allows HR Admins to filter and export leave requests by department, date range, and status. The existing Attendance Report (Phase 4) is unchanged. No schema changes in this phase.

---

## Orchestrator Routing

```
Category:         Not declared in plan.md Phase 8 block → defaulted to New Feature (WARNING logged)
Schema changes:   No
Agents invoked:   implementer → test-writer → test-runner → impact-analyzer → docs-sync → doc-writer → unlock-checker
Agents skipped:   schema-guardian (no schema changes)
```

---

## Implementation

```
Implementer Report
Files Created:    supabase/functions/get-dashboard-metrics/index.ts
                  src/lib/dashboard.ts
                  src/pages/hr-admin/LeaveReportPage.tsx
                  src/tests/dashboard/dashboard.test.tsx
Files Modified:   src/pages/hr-admin/DashboardPage.tsx (placeholder → live metrics)
                  src/pages/manager/DashboardPage.tsx (placeholder → live team dashboard)
                  src/router/index.tsx (added /hr-admin/leave-report route)
                  src/components/layout/Sidebar.tsx (added Leave Report nav item)
Tasks Completed:
  - get-dashboard-metrics Edge Function: JWT verify → role check → 5 parallel aggregate queries → metrics response
  - HR Admin Dashboard: 5 metric cards with skeleton loading, error handling, clickable links, Reports + Management quick panels
  - Manager Dashboard: stat row (present/on-leave/pending), pending leave queue (top 5 + overflow link), team attendance today (top 5 + overflow link), 14-day leave calendar table
  - Leave Report: department filter (async-loaded dropdown), date range, status filter, run-on-click, results table, CSV export
  - src/lib/dashboard.ts: getHrDashboardMetrics() (Edge Function call), getTeamLeaveCalendar(), getLeaveReport()
  - Router + Sidebar: /hr-admin/leave-report wired
Tasks Blocked:    None
Mockup Deviations:
  - Mockup shows HR Dashboard as screen 12 with metric cards — implemented as specified
  - Manager Dashboard not explicitly shown in mockup as a distinct screen — built as the /manager/dashboard route combining leave queue + attendance + calendar widgets
Notes:            AttendanceReportPage from Phase 4 is fully functional — not touched.
                  get-dashboard-metrics Edge Function requires deployment to Supabase before HR Dashboard works in production.
                  Pre-existing TypeScript errors in onboarding.ts, NotificationsPage, payslip test carry over — not introduced by Phase 8.
```

---

## Tests

```
Test Writer Report
Unit Tests:        3 — lib exports verified (getHrDashboardMetrics, getTeamLeaveCalendar, getLeaveReport)
Integration Tests: 23 — HrAdminDashboardPage (5), ManagerDashboardPage (8), LeaveReportPage (10)
Migration Tests:   N/A — no schema changes
Manual Test Cases: 8 — listed below
Total:             26 test cases written
Test Runner:       PASS — 26/26
```

---

## Downstream Impact

```
Impact Analyzer Report
Downstream Phases Checked: 9, 10, 11
Phases Updated:   Phase 9 — Edge Function auth pattern documented (JWT verify via admin client + users.role check);
                             reference: supabase/functions/get-dashboard-metrics/index.ts
                  Phase 11 — E2E checklist updated: HR dashboard metrics, manager dashboard, leave report CSV export,
                              /hr-admin/leave-report smoke test
Decisions Logged: 2 (see project-state.md Key Decisions Log)
High-Impact Flags: None
docs/state/project-state.md: Key Decisions Log updated
```

---

## Docs Updated

| Doc | Update |
|---|---|
| `docs/living/API.md` | Dashboards & Reports section: get-dashboard-metrics Edge Function, dashboard lib functions |
| `docs/living/FEATURES.md` | HR Admin Dashboard, Manager Dashboard, Leave Report feature entries |
| `CHANGELOG.md` | Phase 8 entry prepended |
| `docs/planning/plan.md` | Phase 9 Edge Function auth pattern note; Phase 11 E2E checklist addition |

---

## Execution Timing

| Run | Started | Finished | Duration |
|---|---|---|---|
| /Phase8 implementer | 2026-06-03T08:29:54Z | 2026-06-03T08:35:35Z | 5m 41s |
| /Phase8 test-writer | 2026-06-03T08:36:07Z | 2026-06-03T08:37:16Z | 1m 9s |
| /Phase8 test-runner | 2026-06-03T08:37:29Z | 2026-06-03T08:45:34Z | 8m 5s |
| /Phase8 impact-analyzer | 2026-06-03T08:46:05Z | 2026-06-03T08:47:09Z | 1m 4s |
| /Phase8 docs-sync | 2026-06-03T08:47:47Z | 2026-06-03T08:50:15Z | 2m 28s |
| /Phase8 doc-writer | 2026-06-03T08:50:34Z | 2026-06-03T08:52:00Z | 1m 26s |

---

## Manual Test Cases (M8)

> Require human validation on the Build page before passing the phase.

| ID | Test Case |
|---|---|
| M8-1 | Log in as HR Admin → go to `/hr-admin/dashboard` → page loads with 5 metric cards (Headcount, On Leave Today, Pending Approvals, Attendance Rate, Onboarding Complete). Cards show real numbers (not "—" or skeleton). |
| M8-2 | HR Admin dashboard → click "On Leave Today" card → navigates to `/leave/approvals`. Click back → dashboard still shows correct counts. |
| M8-3 | HR Admin dashboard → Reports panel shows "Attendance Report", "Leave Report", "Leave Approvals" links. Management panel shows "Employees", "Onboarding", "Knowledge Base", "Announcements". Each link navigates correctly. |
| M8-4 | Log in as Manager → go to `/manager/dashboard` → page loads with Present Today, On Leave, Pending Approvals stat cards showing real counts. |
| M8-5 | Manager dashboard → "Pending Leave Requests" section lists pending requests from direct reports with requester name, leave type, and date. "View all" link goes to `/leave/approvals`. |
| M8-6 | Manager dashboard → "Team Attendance Today" section shows today's attendance records for direct reports with status badges. "View all" link goes to `/attendance/team`. |
| M8-7 | Manager dashboard → "Team Leave — Next 14 Days" section shows approved leave entries for direct reports covering the next two weeks (or "No approved leave" empty state). |
| M8-8 | Log in as HR Admin → go to `/hr-admin/leave-report` → select a department, set a date range, click "Run Report" → table shows filtered leave requests with employee, department, leave type, dates, days, status badge. Click "Export CSV" → CSV file downloads and opens correctly with correct columns and data. |

---

## Deferred / Manual Steps

| Item | Status | Notes |
|---|---|---|
| Deploy `get-dashboard-metrics` Edge Function | Required for production | `supabase functions deploy get-dashboard-metrics` |
| `birthday-reminders` cron (Phase 5 M5-10) | Deferred | Still not scheduled — carries over |
| SendGrid / PAYSLIP_WEBHOOK_SECRET (Phase 6) | Deferred | Still manual ops steps |

---

## Deviations Log

| Deviation | Type | Reason |
|---|---|---|
| Category field missing from Phase 8 plan block | Scope note | No `Category:` line in plan.md; defaulted to New Feature |
| Manager Dashboard not in mockup as distinct screen | Design gap | Mockup only lists it as screen context; built as /manager/dashboard with composite widgets |
