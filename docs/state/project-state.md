# Project State — MyHR
> Live heartbeat. Owned by doc-writer and unlock-checker agents. Do not edit manually during active phases.
> Last updated: 2026-06-02 (initialized)

---

## Current Status

```
Project:        MyHR
Current Phase:  6
Phase Status:   🔄 In Progress
Next Phase:     7 — Onboarding Tracking
Last Updated:   2026-06-03
```

---

## Phase Log

| Phase | Status | Completed | Notes |
|---|---|---|---|
| Phase 1 | ✅ Pass | 2026-06-01 | Foundation, Auth, Audit & App Shell |
| Phase 2 | ✅ Pass | 2026-06-02 | Employee Directory |
| Phase 3 | ✅ Pass | 2026-06-02 | Leave Management |
| Phase 4 | ✅ Pass | 2026-06-02 | Attendance & Time Tracking |
| Phase 5 | ✅ Pass | 2026-06-03 | Approvals & Notifications — M5-10 deferred (cron not yet scheduled) |
| Phase 6 | 🔄 In Progress | — | Payslip Email Notification Bridge |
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
| Phase 5 | notifications.type uses text+CHECK not enum | Consistent with Phase 4 status pattern; values: leave\|payslip\|announcement\|birthday\|system | Phase 6 payslip webhook inserts type='payslip'; Phase 9 AI context may surface notification summaries |
| Phase 5 | create_notification() is service_role only | No client can forge notifications; only Edge Functions and DB triggers may write | Phase 6 payslip webhook Edge Function uses service_role — correct; Phase 10 AI cannot notify directly, must go through server function |
| Phase 5 | Resend email triggered by Database Webhook (not pg_net) | pg_net adds complexity and latency inside transactions; webhook is async and reliable | Phase 6 must NOT configure a second webhook for payslip type — send-notification-email skips 'payslip' explicitly; Phase 6 owns payslip email delivery |
| Phase 5 | Realtime enabled on notifications table via supabase_realtime publication | Bell badge updates live without polling | Phase 6 payslip notifications surface immediately in the realtime channel with no additional config |

---

## Schema Migration History

| # | Phase | Migration | Risk | Applied | Notes |
|---|---|---|---|---|---|
| 1 | Phase 1 | 20260601000000_phase1_foundation | 🟢 Low | ✅ 2026-06-01 | users, departments, audit_logs, company_settings, RLS, triggers |
| 2 | Phase 2 | 20260601000001_phase2_directory | 🟢 Low | ✅ 2026-06-02 | FTS index on users, avatars storage bucket + RLS policies |
| 3 | Phase 3 | 20260602000000_phase3_leave | 🟢 Low | ✅ 2026-06-02 | leave_types, holidays, leave_requests, leave_balances, RPC functions, RLS |
| 4 | Phase 4 | 20260602000001_phase4_attendance | 🟢 Low | — | attendance_logs, clock_in/clock_out/mark_absent_for_today RPCs, RLS |
| 5 | Phase 5 | 20260602000002_phase5_notifications | 🟢 Low | ✅ 2026-06-02 | notifications, announcements tables; create_notification/create_birthday_reminders RPCs; leave notify trigger; announcement fanout trigger; Realtime enabled |

---

## Mockup Deviations Log

_(populated by doc-writer when deviations are recorded in handoffs)_

---

## Pending Agent Proposals

_(populated when meta-agent runs)_
