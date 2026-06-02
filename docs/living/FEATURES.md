# Feature Catalog
> Maintained by docs-sync agent. Never edit manually during active phases.
> Every update marked: `> Updated: Phase [N] — [reason]`

> Stakeholder view of what this project does today.

## Authentication & Role-Based Access
Status: Active
Summary: Email/password login with 4-tier role hierarchy (employee, manager, hr_admin, super_admin). Session persists across refreshes, auto-refreshes tokens, guards re-validate live session.
Origin: Phase 1 — Foundation, Auth, Audit & App Shell

## Employee Directory
Status: Active
Summary: Searchable, filterable employee card grid with profile pages, avatar upload, and HR admin add/edit/deactivate flows.
Origin: Phase 2 — Employee Directory

## Leave Management
Status: Active
Summary: Employees apply for leave (type, date range, half-day); system calculates business hours excluding weekends and public holidays; managers/HR approve or reject with comment; employees view history and balances; HR admin configures leave types. Balance unit: hours (matching legacy system). Concurrency-safe approval prevents overdraw.
Origin: Phase 3 — Leave Management

## Attendance & Time Tracking
Status: Active
Summary: Employees clock in/out from the browser; server timestamp is authoritative. Status auto-resolved as Present (on time), Late (after cutoff), or On Leave (approved leave day). Optional GPS capture when company setting requires it — denial shows a non-blocking notice but clock-in still succeeds. Employees absent at cutoff are auto-marked by a daily Edge Function cron. Managers see a real-time team attendance board filtered by date. HR Admins run full attendance reports by employee and date range with CSV export.
Origin: Phase 4 — Attendance & Time Tracking

## Approvals & Notifications
Status: Active
Summary: Real-time in-app notification centre (bell icon with live unread badge via Supabase Realtime) with mark-as-read and mark-all-as-read. Leave workflow events auto-notify the right recipient: manager notified on leave submission, employee notified on approval or rejection. Transactional email delivery via Resend (Database Webhook trigger). Birthday and work-anniversary reminders delivered daily via Edge Function cron. HR Admins broadcast announcements to all users or a specific role; a DB trigger fans out one notification per targeted employee on post.
Origin: Phase 5 — Approvals & Notifications
