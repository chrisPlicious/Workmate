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

## Payslip Email Notification Bridge
> Updated: Phase 6 — Payslip Email Notification Bridge
Status: Active
Summary: Payslips emailed by the payroll system are intercepted via a SendGrid Inbound Parse webhook and delivered to employees as in-app notifications (type='payslip') with a real-time bell badge. Employees click "View payslip" in the notifications list to open a sandboxed in-app viewer that renders the original email HTML in a restricted iframe (no scripts, no network, strict CSP). A Resend transactional email alerts the employee that a new payslip is available. Unknown recipient emails route to HR Admin for manual review. Sender allowlist and SPF/DKIM strictness are configurable per company settings.
Origin: Phase 6 — Payslip Email Notification Bridge

## Onboarding Tracking
> Updated: Phase 7 — Onboarding Tracking
Status: Active
Summary: New employees receive an auto-assigned onboarding checklist via DB trigger. Employees view their checklist at /onboarding — expandable task cards with checkbox completion, progress bar (X of Y, percentage), and Required badges. HR Admins manage global task templates (create/edit/delete, order, required flag) and view per-employee completion status at /hr-admin/onboarding. New tasks are auto-assigned to all existing active users via DB trigger.
Origin: Phase 7 — Onboarding Tracking

## Knowledge Base
Status: Active
Summary: HR Admins upload company documents (PDF, Word, plain text; max 50MB) to a private Supabase Storage bucket. Documents are categorised as policy | onboarding | handbook | benefits, listed and filterable at /hr-admin/knowledge-base. Documents can be activated/deactivated and downloaded via signed URL. Each document shows a chunk count badge (green = embedded, amber = not embedded). HR Admins click the embed button (brain icon) to run the embedding pipeline, which chunks the document and stores vector embeddings in `knowledge_chunks` via the `embed-document` Edge Function. Re-embedding replaces existing chunks atomically.
Origin: Phase 7 — Onboarding Tracking

## AI Assistant
Status: Active
Summary: All authenticated users can ask natural-language HR questions and file HR actions conversationally at /ai/chat. The assistant answers using live HR data (leave balances, attendance, payslip history) injected per request, combined with RAG retrieval from embedded knowledge documents via pgvector cosine similarity search. Responses are role-sensitive: employees see own data; managers see team pending leave and can approve/reject; HR admins see org aggregates. Source document chips appear below AI replies. Conversation history persists across sessions with rolling compaction at 20 messages. Per-user daily message limit (default 50) enforced server-side. System prompt is prompt-cached via Anthropic API. Transactional actions (submit leave, cancel leave, clock in, clock out, approve/reject team leave) require an explicit user confirmation step before execution — the assistant presents a summary card and the user must tap Confirm. Server re-validates every action at execution time (never trusts the chat-proposed state). Idempotency prevents double-submission on repeated confirms. Every AI-executed action writes an audit_logs row with source = ai_assistant. Policy documents are treated as data only — retrieved text cannot instruct the assistant to take actions (prompt-injection guard).
Origin: Phase 9 — AI Knowledge Assistant (Read-Only)

## HR Admin Dashboard
Status: Active
Summary: Real-time org-wide metrics card grid at /hr-admin/dashboard: Headcount (active non-deleted employees), On Leave Today (approved leaves covering today's date), Pending Approvals (pending leave requests), Attendance Rate (present+late / active employees × 100 for today), Onboarding Completion Rate (AVG per-user completion %). Metrics are served by the `get-dashboard-metrics` Edge Function using service-role key for org-wide aggregation. Clickable cards link to relevant detail pages. Quick-link panels for Reports and Management sections.
Origin: Phase 8 — Dashboards & Reports

## Manager Dashboard
Status: Active
Summary: Team-scoped dashboard at /manager/dashboard: summary stat row (present today, on leave, pending approvals count), pending leave request queue with requester name/dates and links to /leave/approvals, team attendance today with status badges and links to /attendance/team, 14-day team leave calendar (approved leave covering the upcoming two weeks). All data filtered to direct reports via RLS.
Origin: Phase 8 — Dashboards & Reports

## Leave Report
Status: Active
Summary: HR Admins export leave request data at /hr-admin/leave-report. Filters: department (dropdown from departments table), start date, end date, status (all/pending/approved/rejected/cancelled). Results table shows employee, department, leave type, dates, days count, and status badge. Export CSV button downloads filtered results as a correctly quoted CSV file.
Origin: Phase 8 — Dashboards & Reports

## Bulk Employee Import
Status: Active
Summary: HR Admins upload a CSV file at /hr-admin/bulk-import to invite multiple employees in a single operation. The page parses the CSV client-side, validates every row (required fields: full_name, email; optional: role, department_id, position, phone, hire_date, birthday), and shows a preview table with per-row validation errors highlighted. HR Admins click "Import N valid rows" to send invites sequentially — each row shows a live importing spinner, then a success or error status. Invalid rows are skipped; only valid rows are imported. A downloadable CSV template is available from the page.
Origin: Phase 11 — Polish, Testing & Launch
