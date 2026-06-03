# Phase 6 Handoff — Payslip Email Notification Bridge
> Location: docs/handoffs/hand-off-phase6.md
> Status: AWAITING HUMAN VALIDATION

Phase 6 delivers the full payslip email notification pipeline. When the payroll system emails a payslip to an employee, a SendGrid Inbound Parse webhook fires the `receive-payslip-email` Edge Function, which sanitizes the HTML, matches the employee by `to` address, writes a `payslip` notification, and sends a Resend arrival email. Employees see the bell badge increment in real time, find the notification in `/notifications` with a distinct envelope+money icon and "View payslip" CTA, and can open the payslip in a sandboxed iframe viewer at `/payslip/:notificationId`. Unknown recipient addresses route to HR Admin for manual review. No schema changes — reuses `notifications.metadata` (Phase 5) and `company_settings` fields (Phase 1).

---

## Orchestrator Routing

```
Category:         Not declared in plan.md Phase 6 block → defaulted to New Feature (WARNING logged)
Schema changes:   None — no new tables; reuses notifications.metadata + company_settings.payslip_sender_allowlist + email_provider_config
Agents invoked:   implementer → test-writer → test-runner → impact-analyzer → docs-sync → doc-writer → unlock-checker
Agents skipped:   schema-guardian (no schema changes)
Reason:           Schema changes: None → skip schema-guardian per routing rules
```

---

## Implementation

```
Implementer Report
Files Created:    supabase/functions/receive-payslip-email/index.ts
                  src/pages/payslip/PayslipViewerPage.tsx
Files Modified:   src/pages/notifications/NotificationsPage.tsx
                  src/router/index.tsx
                  src/components/layout/Sidebar.tsx
Tasks Completed:
  - receive-payslip-email Edge Function: SendGrid Inbound Parse handler, webhook secret auth,
    sender allowlist enforcement, SPF/DKIM strict-auth (configurable), HTML sanitizer,
    employee match by to-email, create_notification RPC call, Resend arrival email,
    HR Admin fallback for unmatched recipients
  - PayslipViewerPage: sandboxed iframe (sandbox="", referrerpolicy="no-referrer", CSP meta),
    payslip metadata header (subject, from, received date), mark-as-read on load, error states
  - NotificationsPage: "View payslip" CTA for payslip notifications with html_body,
    stacked payments+mail icon for payslip type
  - Router: /payslip/:notificationId route added (all authenticated users)
  - Sidebar: "Payslips" nav item wired to /notifications (was placeholder)
Tasks Blocked:    None
Mockup Deviations: None (no payslip screens in mockup)
Notes:            send-notification-email already skips type='payslip' from Phase 5 stub.
                  No PAYSLIP_WEBHOOK_SECRET set yet — manual step documented in OPERATIONS.md.
```

---

## Downstream Impact

```
Impact Analyzer Report
Downstream Phases Checked: 7, 8, 9, 10, 11
Phases Updated:   Phase 9 — payslip query pattern documented (notifications WHERE type='payslip');
                             html_body excluded from AI context (privacy + token budget)
                  Phase 11 — added PAYSLIP_WEBHOOK_SECRET + SendGrid webhook + allowlist setup
                              to production launch checklist
Decisions Logged: 5 (see project-state.md Key Decisions Log)
High-Impact Flags: None
docs/state/project-state.md: Key Decisions Log populated
```

---

## Docs Updated

| Doc | Update |
|---|---|
| `docs/living/API.md` | Phase 6 section: Edge Function contract, metadata shape, client route, company_settings fields |
| `docs/living/FEATURES.md` | Payslip Email Notification Bridge feature entry |
| `docs/living/OPERATIONS.md` | receive-payslip-email setup steps + send-notification-email payslip skip note |
| `docs/living/BUSINESS_RULES.md` | Payslip Email Bridge rules: allowlist, SPF/DKIM, fallback, HTML sanitization, viewer security, RLS, idempotency |
| `CHANGELOG.md` | Phase 6 entry prepended |
| `docs/planning/plan.md` | Phase 9 payslip context note; Phase 11 production setup checklist |

---

## Execution Timing

| Run | Started | Finished | Duration |
|---|---|---|---|
| /Phase6 implementer | 2026-06-03T05:55:41Z | 2026-06-03T05:57:47Z | 2m 6s |
| /Phase6 test-writer | 2026-06-03T05:58:02Z | 2026-06-03T05:59:08Z | 1m 6s |
| /Phase6 test-runner | 2026-06-03T05:59:19Z | 2026-06-03T06:00:11Z | 52s |
| /Phase6 impact-analyzer | 2026-06-03T06:00:24Z | 2026-06-03T06:02:14Z | 1m 50s |
| /Phase6 docs-sync | 2026-06-03T06:02:28Z | 2026-06-03T06:05:27Z | 2m 59s |
| /Phase6 doc-writer | 2026-06-03T06:05:40Z | 2026-06-03T06:08:04Z | 2m 24s |

---

## Manual Test Cases (M6)

> Require human validation on the Build page before passing the phase.

| ID | Test Case |
|---|---|
| M6-1 | Navigate to `/notifications` as employee → list loads without errors. Sidebar "Payslips" link navigates to `/notifications`. |
| M6-2 | (Requires SendGrid webhook configured) Send a test email from an allowlisted sender to the employee's registered email → `receive-payslip-email` Edge Function receives it → notification appears in `/notifications` with `payments`+`mail` stacked icon and "View payslip" CTA. |
| M6-3 | Click "View payslip" → `/payslip/:id` loads → shows subject, from name/email, received date → iframe renders the HTML content → notification is marked as read (blue highlight disappears). |
| M6-4 | Inspect iframe attributes → `sandbox=""` (empty, no permissions) and `referrerpolicy="no-referrer"` present. |
| M6-5 | Send a payslip email to an address not registered in the system → no employee notification created → HR Admin receives a "Unmatched Payslip Email" system notification with the unmatched `to` address. |
| M6-6 | (Requires PAYSLIP_WEBHOOK_SECRET configured) Call `/functions/v1/receive-payslip-email` without `?secret=` → returns 401. Call with wrong secret → returns 401. Call with correct secret → processes normally. |
| M6-7 | (Requires Resend configured) Send a test payslip → employee receives a "New Payslip Available" Resend email at their registered address with correct subject. |
| M6-8 | Navigate to `/payslip/<non-existent-id>` → error state shows "Payslip not found". Navigate to `/payslip/<leave-notification-id>` → error state shows "This notification is not a payslip". |
| M6-9 | (Deferred — requires live SendGrid) Set `payslip_sender_allowlist = ['legitimate@payroll.com']` in company_settings → send webhook from `unknown@other.com` → webhook returns `{ rejected: 'sender_not_allowed' }` → no notification created. |

---

## Deferred / Manual Steps

| Item | Status | Notes |
|---|---|---|
| `PAYSLIP_WEBHOOK_SECRET` secret | Manual step | Set in Supabase dashboard → Edge Functions → receive-payslip-email → Secrets |
| SendGrid Inbound Parse webhook URL | Manual step | Configure in SendGrid dashboard per OPERATIONS.md setup steps |
| `company_settings.payslip_sender_allowlist` | Manual step | Populate with actual payroll sender email(s) via Supabase dashboard or super_admin UI |
| `birthday-reminders` cron (Phase 5 M5-10) | Deferred from Phase 5 | Still not scheduled — carries over |

---

## Deviations Log

| Deviation | Type | Reason |
|---|---|---|
| Category field missing from Phase 6 plan block | Scope note | plan.md Phase 6 block has no `Category:` line; orchestrator defaulted to New Feature per documented fallback rule |
| Sidebar "Payslips" wires to /notifications (no separate list) | Design decision | Plan scope says payslips appear in notifications list; dedicated list page not in scope |
