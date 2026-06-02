# Project State — MyHR
> Live heartbeat. Owned by doc-writer and unlock-checker agents. Do not edit manually during active phases.
> Last updated: 2026-06-02 (initialized)

---

## Current Status

```
Project:        MyHR
Current Phase:  4
Phase Status:   🔄 In Progress
Next Phase:     5 — Approvals & Notifications
Last Updated:   2026-06-02
```

---

## Phase Log

| Phase | Status | Completed | Notes |
|---|---|---|---|
| Phase 1 | ✅ Pass | 2026-06-01 | Foundation, Auth, Audit & App Shell |
| Phase 2 | ✅ Pass | 2026-06-02 | Employee Directory |
| Phase 3 | ✅ Pass | 2026-06-02 | Leave Management |
| Phase 4 | 🔄 In Progress | — | Attendance & Time Tracking |
| Phase 5 | ⏳ Locked | — | Approvals & Notifications |
| Phase 6 | ⏳ Locked | — | Payslip Email Notification Bridge |
| Phase 7 | ⏳ Locked | — | Onboarding Tracking |
| Phase 8 | ⏳ Locked | — | Dashboards & Reports |
| Phase 9 | ⏳ Locked | — | AI Knowledge Assistant (Read-Only) |
| Phase 10 | ⏳ Locked | — | AI Transactional Assistant |
| Phase 11 | ⏳ Locked | — | Polish, Testing & Launch |

> Statuses: ⏳ Locked · 🔄 In Progress · ✅ Pass · ❌ Failed · 🔁 Revised

---

## Key Decisions Log

| Phase | What changed | Why | What it affects |
|---|---|---|---|
| Phase 3 | Leave unit is hours (not days) | Company's legacy system uses hours; reference image confirmed (Emergency 22h, Sick 36h, Vacation 73h) | Phase 8 dashboards must display hours; Phase 10 AI tool-call uses hours |
| Phase 3 | Flat annual grant model | HR confirmed; simpler than accrual, no cron needed | Phase 4+ unaffected; carry-over can be added as column later |
| Phase 4 | attendance_logs.status uses CHECK constraint (text) not enum | Consistent with leave_requests.status pattern; values: present\|absent\|late\|half_day\|on_leave | Phase 8 attendance rate reads status='present'; Phase 9 AI context injection uses same field |
| Phase 4 | mark_absent_for_today() is service_role only | Security: no client can forge absent marks; only Edge Function cron may call it | Phase 10 AI tool-call cannot trigger absent marking — must go through Edge Function |
| Phase 4 | getCompanySettings() lives in src/lib/attendance.ts | Single source for company settings fetch; reusable | Phase 5+ can import from attendance lib; avoid duplicating settings fetches |

---

## Schema Migration History

| # | Phase | Migration | Risk | Applied | Notes |
|---|---|---|---|---|---|
| 1 | Phase 1 | 20260601000000_phase1_foundation | 🟢 Low | ✅ 2026-06-01 | users, departments, audit_logs, company_settings, RLS, triggers |
| 2 | Phase 2 | 20260601000001_phase2_directory | 🟢 Low | ✅ 2026-06-02 | FTS index on users, avatars storage bucket + RLS policies |
| 3 | Phase 3 | 20260602000000_phase3_leave | 🟢 Low | ✅ 2026-06-02 | leave_types, holidays, leave_requests, leave_balances, RPC functions, RLS |
| 4 | Phase 4 | 20260602000001_phase4_attendance | 🟢 Low | — | attendance_logs, clock_in/clock_out/mark_absent_for_today RPCs, RLS |

---

## Mockup Deviations Log

_(populated by doc-writer when deviations are recorded in handoffs)_

---

## Pending Agent Proposals

_(populated when meta-agent runs)_
