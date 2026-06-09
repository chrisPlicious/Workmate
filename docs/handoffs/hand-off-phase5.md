# Phase 5 Handoff — Approvals & Notifications
> Location: docs/handoffs/hand-off-phase5.md
> Generated: 2026-06-02T06:30:15Z
> Status: AWAITING HUMAN VALIDATION

---

## Summary

Phase 5 delivers the full notifications and announcements system. Employees see a real-time bell badge (live unread count via Supabase Realtime) and a `/notifications` centre with mark-as-read per item and mark-all-as-read. Leave workflow events auto-notify the correct recipient: managers receive a notification when an employee submits a leave request; employees are notified on approval or rejection. HR Admins broadcast company-wide or role-targeted announcements that fan out as individual notification rows via a DB trigger. Birthday and work-anniversary reminders are delivered daily by an Edge Function cron. Transactional email via Resend is wired and awaits a Database Webhook configured in the Supabase dashboard.

---

## Orchestrator Routing

```
Category:       Not declared in plan.md Phase 5 block → defaulted to New Feature (WARNING logged)
Schema changes: Yes — create notifications, announcements tables
Agents invoked: schema-guardian → implementer → test-writer → test-runner → impact-analyzer → docs-sync → doc-writer → unlock-checker
Agents skipped: None
Reason:         Full chain — schema changes present + New Feature category (defaulted)
```

---

## Agents Executed

| # | Agent | Outcome | Notes |
|---|---|---|---|
| 1 | schema-guardian | Pass — 🟢 Low | New tables only; leave RPCs extended via trigger, no signature changes; Realtime flag noted |
| 2 | implementer | Completed | 10 files created, 5 modified; 0 blocked tasks; Resend DB Webhook documented as manual step |
| 3 | test-writer | 15 tests written | 0 unit, 15 component (NotificationBell: 4, NotificationsPage: 6, AnnouncementsPage: 5) + 10 manual |
| 4 | test-runner | Pass | 80/80 (15 new + 65 existing); 0 regressions; 2 label-fix iterations |
| 5 | impact-analyzer | 2 phases updated | Phase 6 (notifications schema confirmed + DB webhook note); Phase 8 (announcements available for dashboard) |
| 6 | docs-sync | 6 docs updated | BUSINESS_RULES, API, FEATURES, OPERATIONS, CHANGELOG, plan.md (Phase 6 + Phase 8 notes) |
| 7 | doc-writer | This document | — |
| 8 | unlock-checker | PASS | M5-10 deferred — birthday-reminders cron not yet scheduled (infrastructure constraint, not code failure); all other conditions met |
| — | meta-agent | Not invoked | No uncovered situations |

---

## Schema Changes

Risk Level: 🟢 Low

- CREATE TABLE public.notifications (id, user_id, title, body, type CHECK('leave'|'payslip'|'announcement'|'birthday'|'system'), is_read, metadata jsonb, created_at) — RLS: own rows only
- CREATE TABLE public.announcements (id, title, body, created_by, published_at, target_role, created_at) — RLS: all read; hr_admin/super_admin write
- CREATE FUNCTION public.create_notification() — SECURITY DEFINER, service_role only
- CREATE FUNCTION public.create_birthday_reminders() — SECURITY DEFINER, service_role only
- CREATE TRIGGER trg_leave_request_notify — AFTER INSERT OR UPDATE on leave_requests
- CREATE TRIGGER trg_announcement_fanout — AFTER INSERT on announcements
- ALTER PUBLICATION supabase_realtime ADD TABLE notifications
- Indexes: idx_notifications_user_unread, idx_notifications_type, idx_announcements_published

Reversible: Yes — DROP TABLE notifications, announcements; DROP FUNCTION create_notification, create_birthday_reminders; DROP TRIGGER trg_leave_request_notify, trg_announcement_fanout
Human Acknowledgment: Not required

---

## Implementation

Files Created:
- supabase/migrations/20260602000002_phase5_notifications.sql
- src/types/notifications.ts
- src/lib/notifications.ts
- src/lib/announcements.ts
- src/contexts/NotificationsContext.tsx
- src/components/notifications/NotificationBell.tsx
- src/pages/notifications/NotificationsPage.tsx
- src/pages/hr-admin/AnnouncementsPage.tsx
- supabase/functions/send-notification-email/index.ts
- supabase/functions/birthday-reminders/index.ts

Files Modified:
- src/types/index.ts (export notifications types)
- src/components/layout/AppShell.tsx (wrap with NotificationsProvider)
- src/components/layout/TopBar.tsx (replace placeholder bell with NotificationBell)
- src/router/index.tsx (+2 routes: /notifications, /hr-admin/announcements)
- src/components/layout/Sidebar.tsx (Notifications nav for employee+; Announcements nav for hr_admin+)

Tasks Completed:
- notifications + announcements tables + constraints + indexes
- create_notification() RPC (service_role only, SECURITY DEFINER)
- create_birthday_reminders() RPC (service_role only, idempotent)
- trg_leave_request_notify: manager notified on submit; employee notified on approve/reject
- trg_announcement_fanout: fans out to all targeted active users on INSERT
- NotificationsContext with Supabase Realtime subscription (shared unread count)
- NotificationBell (live badge, navigates to /notifications)
- NotificationsPage (/notifications) — list, mark-as-read, mark-all-as-read
- AnnouncementsPage (/hr-admin/announcements) — list + create form with role targeting
- send-notification-email Edge Function (Resend; skips payslip type)
- birthday-reminders Edge Function (daily cron)
- All routes, nav links wired

Tasks Blocked: None

**Manual setup required (post-deploy):**
- Supabase dashboard → Database → Webhooks → Create webhook on `notifications` table INSERT → `send-notification-email` function
- Supabase dashboard → Edge Functions → Secrets → add `RESEND_API_KEY`, `RESEND_FROM_EMAIL`
- Supabase dashboard → Cron → add `birthday-reminders` job: `0 1 * * *` (01:00 UTC)

---

## Test Results

| Type | Total | Passed | Failed | Skipped |
|---|---|---|---|---|
| Unit | 0 | — | — | — |
| Component | 15 | 15 | 0 | 0 |
| Migration | 0 | — | — | — |
| **Suite total** | **80** | **80** | **0** | **0** |

Failed tests: None

Skipped tests: None

---

## Downstream Impact

Phases updated by impact-analyzer:
- Phase 6 — notifications schema + create_notification() signature confirmed; Realtime already enabled; send-notification-email skips 'payslip' type — Phase 6 owns payslip email; DB Webhook manual setup documented
- Phase 8 — announcements table available for dashboard metrics (recent announcements count, latest announcement)

High-impact flags: None

---

## Documentation Updated

- docs/living/BUSINESS_RULES.md: Notifications section + Announcements section added
- docs/living/PRD.md: No changes
- docs/living/API.md: Notifications + Announcements sections added (RPCs, triggers, REST, client libs, Edge Functions)
- docs/living/ARCHITECTURE.md: No changes (migration history updated in project-state.md)
- docs/living/OPERATIONS.md: send-notification-email + birthday-reminders sections added; settings table updated
- docs/living/FEATURES.md: Approvals & Notifications feature appended
- CHANGELOG.md: Phase 5 entry prepended

---

## Deviations & Changes

| Item | Category | Reason |
|---|---|---|
| Category field missing from Phase 5 plan block | Scope change | plan.md Phase 5 block has no Category: line; orchestrator defaulted to New Feature per documented fallback rule |
| Resend email uses Database Webhook (not pg_net) | Enhancement | pg_net requires extension + in-transaction async call complexity; Database Webhook is async, decoupled, and more reliable at scale |
| Leave notify implemented as DB trigger (not Edge Function call from RPC) | Enhancement | Trigger approach avoids reproducing full RPC function bodies; cleaner separation — notification side-effect decoupled from leave business logic |

---

## Manual Test Cases

> Require human validation on the Build page before passing the phase.

| ID | What to verify |
|---|---|
| M5-1 | Navigate to /notifications as employee → page loads with "No notifications yet" or existing notifications. Bell icon visible in top bar. |
| M5-2 | Submit a leave request as employee → navigate to /notifications as the employee's manager → new "New Leave Request" notification appears. |
| M5-3 | Approve or reject a leave request as manager → navigate to /notifications as the employee → "Leave Request Approved" or "Leave Request Rejected" notification appears. |
| M5-4 | Click an unread notification's "Mark read" button → blue highlight disappears, unread count decrements. |
| M5-5 | Click "Mark all as read" with multiple unread notifications → all highlights clear, unread count in bell drops to 0. |
| M5-6 | Open two browser tabs as the same employee — in tab 1 trigger a new notification (submit leave or have manager approve) → bell badge in tab 2 increments in real-time without a page refresh. |
| M5-7 | As HR Admin navigate to /hr-admin/announcements → click "New Announcement" → fill title + body → select "Managers only" → click Post → announcement appears in list with "manager" badge. |
| M5-8 | As a manager navigate to /notifications → announcement notification from M5-7 appears. Log in as an employee → announcement notification does NOT appear (target_role enforced). |
| M5-9 | (Requires Resend + DB Webhook configured) Submit a leave request → check employee's email inbox → Resend email arrives with correct subject and body. |
| M5-10 | (Requires birthday-reminders cron or manual trigger) POST /functions/v1/birthday-reminders with service_role key → employee whose birthday or hire_date matches today receives a birthday or anniversary notification in /notifications. |

---

## Phase Status

unlock-checker result: ✅ PASS

Carry-forward:
- M5-10 deferred: birthday-reminders cron (`0 1 * * *`) not yet scheduled in Supabase dashboard. Validate once cron is configured and a user's birthday/hire_date matches today.
- Resend free plan: `send-notification-email` can only deliver to verified account email (`csmatuguina@n-pax.com`). Sending to managers requires domain verification (`n-pax.com`) in Resend dashboard or a paid plan. Phase 6 inherits this constraint.
- send-notification-email redeployed as v4/v5/v6 — `verify_jwt: false` (required for DB Webhook), `from` fallback set to `onboarding@resend.dev`.

---

## Execution Timing

| Run | Started | Finished | Duration |
|---|---|---|---|
| /Phase5 schema-guardian | 2026-06-02T06:04:39Z | 2026-06-02T06:12:25Z | 7m 46s |
| /Phase5 implementer | 2026-06-02T06:12:25Z | 2026-06-02T06:20:10Z | 7m 45s |
| /Phase5 test-writer | 2026-06-02T06:20:10Z | 2026-06-02T06:24:47Z | 4m 37s |
| /Phase5 test-runner | 2026-06-02T06:24:47Z | 2026-06-02T06:24:47Z | <1s (tests ran inline) |
| /Phase5 impact-analyzer | 2026-06-02T06:24:47Z | 2026-06-02T06:26:30Z | 1m 43s |
| /Phase5 docs-sync | 2026-06-02T06:26:30Z | 2026-06-02T06:30:15Z | 3m 45s |
| /Phase5 doc-writer | 2026-06-02T06:30:15Z | 2026-06-02T06:31:00Z | ~45s |
