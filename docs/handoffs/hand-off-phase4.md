# Phase 4 Handoff — Attendance & Time Tracking
> Location: docs/handoffs/hand-off-phase4.md
> Generated: 2026-06-02T04:21:28Z
> Status: AWAITING HUMAN VALIDATION

---

## Summary

Phase 4 delivers the full attendance and time tracking module. Employees can clock in/out from the browser with server-authoritative timestamps; status (Present/Late/On Leave) is resolved automatically against the company timezone and cutoff time. A daily Edge Function cron auto-marks absent employees after cutoff. Managers have a real-time team attendance board; HR Admins have a full filterable report with CSV export.

---

## Orchestrator Routing

```
Category:       New Feature (Category: not declared in plan.md — defaulted to New Feature per orchestrator rules; WARNING logged)
Schema changes: Yes — create attendance_logs table
Agents invoked: schema-guardian → implementer → test-writer → test-runner → impact-analyzer → docs-sync → doc-writer → unlock-checker
Agents skipped: None
Reason:         Full chain — schema changes present + New Feature category
```

---

## Agents Executed

| # | Agent | Outcome | Notes |
|---|---|---|---|
| 1 | schema-guardian | Pass — 🟢 Low | New table only; attendance_cutoff_time + gps_required already in company_settings from Phase 1 |
| 2 | implementer | Completed | 7 files created, 5 modified; 0 blocked tasks |
| 3 | test-writer | 25 tests written | 2 unit (formatTime), 23 component (ClockPage 11, TeamAttendancePage 6, AttendanceReportPage 6) + 10 manual |
| 4 | test-runner | Pass | 65/65 (25 new + 40 existing); 0 regressions |
| 5 | impact-analyzer | 2 phases updated | Phase 8 attendance_rate formula; Phase 10 RPC signatures |
| 6 | docs-sync | 6 docs updated | BUSINESS_RULES, API, ARCHITECTURE, FEATURES, OPERATIONS, CHANGELOG |
| 7 | doc-writer | This document | — |
| 8 | unlock-checker | Pending | Awaiting: Pass Phase4 |
| — | meta-agent | Not invoked | No uncovered situations |

---

## Schema Changes

Risk Level: 🟢 Low

- CREATE TABLE public.attendance_logs (id, user_id, work_date, clock_in_at, clock_out_at, status, location_lat, location_lng) — UNIQUE(user_id, work_date)
- CREATE FUNCTION public.clock_in(p_location_lat, p_location_lng) — SECURITY DEFINER, authenticated
- CREATE FUNCTION public.clock_out() — SECURITY DEFINER, authenticated
- CREATE FUNCTION public.mark_absent_for_today() — SECURITY DEFINER, service_role only
- RLS enabled on attendance_logs; employee: own; manager: direct reports; hr_admin/super_admin: all
- Indexes: idx_attendance_logs_user_date, idx_attendance_logs_work_date, idx_attendance_logs_status

Reversible: Yes — DROP TABLE attendance_logs; DROP FUNCTION clock_in, clock_out, mark_absent_for_today
Human Acknowledgment: Not required

---

## Implementation

Files Created:
- supabase/migrations/20260602000001_phase4_attendance.sql
- supabase/functions/mark-absent/index.ts
- src/types/attendance.ts
- src/lib/attendance.ts
- src/pages/attendance/ClockPage.tsx
- src/pages/attendance/TeamAttendancePage.tsx
- src/pages/hr-admin/AttendanceReportPage.tsx
- src/tests/attendance/attendance.test.tsx

Files Modified:
- src/types/index.ts (export attendance types)
- src/router/index.tsx (+3 routes: /attendance, /attendance/team, /hr-admin/attendance-report)
- src/components/layout/Sidebar.tsx (Attendance→/attendance; +Team Attendance; +Attendance Report)
- src/components/layout/BottomNav.tsx (Clock→/attendance)
- src/pages/employee/DashboardPage.tsx (Clock-in tile navigates to /attendance)

Tasks Completed:
- attendance_logs table + constraints + indexes
- clock_in RPC (server TS, late/present/on_leave logic, GPS optional)
- clock_out RPC
- mark_absent_for_today RPC (service_role only)
- mark-absent Edge Function (daily cron POST)
- ClockPage — clock in/out, GPS prompt, status badge, recent history
- TeamAttendancePage — manager board, date picker, status summary chips
- AttendanceReportPage — HR admin, employee + date filter, CSV export
- Full RLS on attendance_logs
- All routes, nav links, and employee dashboard tile wired

Tasks Blocked: None

---

## Test Results

| Type | Total | Passed | Failed | Skipped |
|---|---|---|---|---|
| Unit | 2 | 2 | 0 | 0 |
| Component | 23 | 23 | 0 | 0 |
| Migration | 0 | — | — | — |
| **Suite total** | **65** | **65** | **0** | **0** |

Failed tests: None

Skipped tests: None

---

## Downstream Impact

Phases updated by impact-analyzer:
- Phase 8 — attendance_rate formula confirmed: COUNT(status IN ('present','late')) / active employees. Use idx_attendance_logs_work_date + idx_attendance_logs_status.
- Phase 10 — AI tool-call RPC signatures confirmed: clock_in(p_location_lat, p_location_lng) and clock_out(). getCompanySettings() importable from src/lib/attendance.ts.

High-impact flags: None

---

## Documentation Updated

- docs/living/BUSINESS_RULES.md: Attendance section added
- docs/living/PRD.md: No changes
- docs/living/API.md: Attendance section added (RPCs + Edge Function + client lib table)
- docs/living/ARCHITECTURE.md: attendance_logs in data model + migration row + 3 design decisions
- docs/living/OPERATIONS.md: Populated (was placeholder) — mark-absent cron + company settings reference
- docs/living/FEATURES.md: Attendance & Time Tracking feature appended
- CHANGELOG.md: Phase 4 entry prepended

---

## Deviations & Changes

| Item | Category | Reason |
|---|---|---|
| Category field missing from Phase 4 plan block | Scope change | plan.md Phase 4 block has no Category: line; orchestrator defaulted to New Feature per documented fallback rule |

---

## Manual Test Cases

> Require human validation on the Build page before passing the phase.

| ID | What to verify |
|---|---|
| M4-1 | Navigate to /attendance as employee → click Clock In → status badge shows Present and clock-in time is displayed. |
| M4-2 | Clock in after 09:00 cutoff (or temporarily set attendance_cutoff_time to a past time) → status badge shows Late. |
| M4-3 | company_settings.gps_required = true → clock in → browser requests location → allow → clock-in succeeds silently with no notice. |
| M4-4 | company_settings.gps_required = true → clock in → deny location → non-blocking amber notice appears → clock-in still succeeds with null location. |
| M4-5 | Clock in successfully → attempt to clock in again on the same day → error message "Already have an attendance record for today" appears. |
| M4-6 | Employee with an approved leave for today navigates to /attendance → on Clock In, status shows On Leave (not Present or Late). |
| M4-7 | Trigger POST /functions/v1/mark-absent (service role) after cutoff → employees with no clock-in and no approved leave gain an Absent record visible in HR attendance report. |
| M4-8 | Manager navigates to /attendance/team → direct reports appear with correct status badges and clock-in/out times; date picker changes the displayed date. |
| M4-9 | HR Admin runs attendance report with employee filter + date range → correct filtered rows shown; click Export CSV → valid .csv file downloads. |
| M4-10 | Clock in on a device set to a different timezone → times in the app display in Asia/Manila (verify clock_in_at stored UTC, formatted local). |

---

## Phase Status

unlock-checker result: Pending until human types: Pass Phase4

Blockers:
- Migration 20260602000001_phase4_attendance.sql not yet applied to Supabase (apply before M4-1 through M4-10 can be tested)
- mark-absent Edge Function not yet deployed to Supabase (required for M4-7)

---

## Execution Timing

| Run | Started | Finished | Duration |
|---|---|---|---|
| /Phase4 schema-guardian | 2026-06-02T04:00:30Z | 2026-06-02T04:02:21Z | 1m 51s |
| /Phase4 implementer | 2026-06-02T04:02:21Z | 2026-06-02T04:10:09Z | 7m 48s |
| /Phase4 test-writer | 2026-06-02T04:10:09Z | 2026-06-02T04:10:34Z | 25s |
| /Phase4 test-runner | 2026-06-02T04:10:34Z | 2026-06-02T04:17:04Z | 6m 30s |
| /Phase4 impact-analyzer | 2026-06-02T04:17:04Z | 2026-06-02T04:18:18Z | 1m 14s |
| /Phase4 docs-sync | 2026-06-02T04:18:18Z | 2026-06-02T04:21:28Z | 3m 10s |
| /Phase4 doc-writer | 2026-06-02T04:21:28Z | 2026-06-02T04:23:00Z | ~1m 32s |
