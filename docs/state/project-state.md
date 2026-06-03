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

| Phase | Decision | Why | Affects |
|---|---|---|---|
| Phase 6 | SendGrid Inbound Parse format used for webhook | Plan's dummy-data strategy; isolate provider parsing layer for easy swap | receive-payslip-email edge function |
| Phase 6 | Webhook auth via query-param `?secret=` | Simplest auth for inbound webhook URL config; secret set as Supabase Edge Function secret | All payslip webhook calls |
| Phase 6 | `sandbox=""` (no permissions) on payslip iframe | Strictest possible CSP; prevents all scripts, forms, network from payslip HTML | PayslipViewerPage |
| Phase 6 | html_body NOT exposed to AI context in Phase 9 | Privacy boundary + token budget; subject+received_at sufficient for payslip queries | Phase 9 AI context injection |
| Phase 6 | Sidebar "Payslips" nav wires to /notifications | Payslip list IS the notifications list (type=payslip); no separate list page in scope | Sidebar, routing |

---

## Schema Migration History

| # | Phase | Migration | Risk | Applied | Notes |
|---|---|---|---|---|---|

---

## Mockup Deviations Log

_(populated by doc-writer when deviations are recorded in handoffs)_

---

## Pending Agent Proposals

_(populated when meta-agent runs)_
