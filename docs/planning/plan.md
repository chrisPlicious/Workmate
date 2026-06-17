# Plan — Workmate (Web-Only, Responsive)

## Problem Statement

The company currently runs three separate legacy applications — one for payroll, one for clock-in/clock-out, and one for leave applications. Each system operates in isolation, requiring employees to context-switch for routine HR tasks and forcing HR administrators to reconcile data across disconnected platforms. None of these tools are responsive, and none of them are intelligent — employees still have to know where to look, who to ask, and how to navigate processes on their own.

This initiative is a modernisation effort. It consolidates all three legacy systems into a single, responsive web HR platform — and goes further by embedding an AI-driven Knowledge Assistant at its core. Employees can ask natural-language questions like "How many leave days do I have left?", "When is my next payslip?", or "What's the policy on emergency leave?" and get instant, accurate answers without opening a ticket or calling HR. The assistant also handles transactions conversationally — an employee can file a leave request, clock in, or cancel an approval entirely through chat. For HR admins, the assistant surfaces insights, answers policy questions from uploaded documents, and helps manage onboarding checklists.

The platform is delivered as a single web application that works on any modern browser — desktop, tablet, or phone — and is installable as a PWA (Progressive Web App) for an app-like experience on mobile, without native app-store distribution. Employees primarily use the responsive phone-browser view; HR admins and managers use the desktop dashboard layout. There is no native iOS/Android app.

What makes this initiative different is not just consolidation — it's intelligence. This is an HR platform that understands context, acts on behalf of the user, and puts the right information in front of the right person at the right time. Success means employees are empowered to self-serve, HR teams spend less time answering repetitive questions, and the organisation has a modern, unified people platform it can build on for years to come.

## Assumptions

These are load-bearing. If any is false, the affected scope changes materially — correct before build.

1. **Payroll emails payslips.** The existing payroll system reliably emails each employee an individual payslip. (If false, all of the payslip phase is invalid — would need direct payroll integration instead.)
2. **Single organisation, single tenant.** One company, one settings singleton. No multi-company / white-label.
3. **One shift per day.** Attendance models a single clock-in/clock-out per work_date. No multi-shift, split shifts, or break tracking.
4. **Web-only, responsive.** The product is a single responsive web app (installable PWA). Employees act mostly on a phone browser; web dashboards serve admin/manager. No native mobile app, no app-store distribution.
5. **Email/password auth at launch.** SSO is "ready" but not in scope unless an open question flips it.
6. **English-first AI.** Assistant ships English; other languages depend on an open question.
7. **Supabase is the system of record** for everything except payslips (which stay in payroll/email).

→ Correct any of these now or build proceeds on them.

## Users & Roles

- **Employee** — can clock in/out, apply for leave, view leave balances and history, receive payslip notifications and view payslip emails in-app, browse the employee directory, track onboarding tasks, and interact with the AI assistant.
- **Manager** — all employee capabilities, plus: view team attendance, approve or reject leave requests, and receive notifications for pending actions.
- **HR Admin** — all manager capabilities, plus: manage employee profiles, configure leave types and policies, run attendance reports, manage user roles, upload HR policy and onboarding documents to the AI knowledge base. Payslip distribution is handled by the existing payroll system via email — no manual upload required.
- **Super Admin** — full system access including company settings, department management, and audit logs (every sensitive write — role changes, leave approvals, profile edits, AI-executed actions — is recorded).

## Core Features

1. Authentication & role-based access control (employee / manager / HR admin / super admin)
2. Employee directory — profiles, departments, positions, contact details
3. Leave / absence management — apply, approve, reject, cancel; leave type config; balance tracking
4. Attendance & time tracking — clock in/out (with optional browser-geolocation check), timesheets, late/absent flags
5. Payslip notification bridge — payslips are auto-sent by the existing payroll system via email; the app detects the email via webhook, raises an in-app notification (and email), and renders the email in-app in a sandboxed iframe when tapped; no payslip data stored in the app
6. Approvals & notifications — in-app realtime notifications (Supabase Realtime) and transactional email (Resend) for leave requests, approvals, rejections, announcements
7. Manager dashboard — team availability calendar, pending approvals queue, attendance overview
8. HR admin dashboard — company-wide metrics, headcount, leave coverage, attendance rates
9. Announcements & birthdays/anniversaries — company-wide notices and employee milestone reminders
10. Onboarding tracking — task checklists per new hire; HR admins manage tasks; employees mark completion; onboarding content searchable via AI assistant
11. AI Knowledge Assistant (read-only) — natural-language Q&A over live HR data (leave balances, payslips, attendance) and RAG over uploaded policy and onboarding documents; role-sensitive responses; per-user rate limiting and token budgeting; prompt-caching of system/policy context to control cost
12. AI Transactional Assistant — conversational workflows for filing leave, clocking in/out, cancelling requests, and approving leave (manager); multi-turn iterative chat with confirmation before any action; server-side re-validation + idempotency on execution; all actions audit-logged
13. Audit logging — immutable record of sensitive writes (role/permission change, leave approve/reject/cancel, profile edits, AI-executed transactions, knowledge-base changes); viewable by Super Admin
14. Compliance & data lifecycle — soft-delete for departed employees (history preserved), data retention policy, and right-to-erasure support (PH Data Privacy Act 10173)

## Tech Stack

- **Frontend:** Vite + React + TypeScript single-page app (SPA). **React Router** for routing with role-based route guards. **No server-render layer** — all custom server logic lives in Supabase Edge Functions. Responsive layout: desktop = 200px sidebar + main content (admin/manager dashboards); mobile/tablet = collapsed navigation (bottom tab bar / hamburger), phone-optimized employee screens. Single Tailwind breakpoint system: mobile `<640px`, tablet `640–1024px`, desktop `≥1024px`.
- **Styling:** Tailwind CSS (via PostCSS). Design tokens (primary `#185FA5`) and breakpoints defined once in `tailwind.config`.
- **PWA:** `vite-plugin-pwa` (Workbox) — web manifest + service worker, installable to home screen on Android/iOS/desktop, app-shell precache, and an **update/skip-waiting flow** so users reliably receive new builds. Service worker also lays groundwork for future Web Push (deferred at launch).
- **Backend:** Supabase (PostgreSQL database, REST/PostgREST API, Realtime subscriptions, Row-Level Security, Auth, File Storage); Supabase Edge Functions for custom logic (webhooks, AI proxy, aggregates, crons).
- **Authentication:** Supabase Auth — email/password with role-based access; SSO-ready. SPA session via `@supabase/supabase-js`: persisted session, automatic token refresh, `onAuthStateChange`; route guards re-validate the live session (not just in-memory state); multi-tab and deep-link handling.
- **AI / Knowledge Assistant:** Claude API (Anthropic) via Supabase Edge Function — live HR data injected as context per user session; HR policy and onboarding documents stored as vector embeddings in pgvector (Supabase) for RAG; multi-turn conversation state managed per session; tool-calling used for transactional actions (submit leave, clock in, approve requests). Cost controls: prompt caching of stable system + policy context, per-user request rate limit, token budget per conversation, rolling-summary compaction for long threads. Security: RAG document content treated as untrusted (no instruction-following from retrieved text); tool calls re-validated server-side at execution.
- **Notifications:** In-app realtime notification centre via **Supabase Realtime** (subscribes to the `notifications` table) + **Resend** for transactional email. No native push at launch; Web Push is deferred behind the PWA service worker.
- **Secrets & environments:** Claude API key, email webhook signing secret, Resend key stored as Supabase Edge Function secrets (never in client bundle). Three environments — dev / staging / prod — with separate Supabase projects and key sets; promote via migration scripts.
- **Hosting:** Supabase (backend + DB); **Vercel or Netlify** for the static SPA build (CDN, cache-control + CSP response headers, instant rollback by redeploying a prior build). No EAS, no OTA, no app-store submission.
- **Email Integration:** Payroll system sends payslips via email to employees; Supabase Edge Function receives webhook from email provider (e.g. SendGrid Inbound Parse, Gmail API, or Outlook webhooks) → matches email to employee → creates in-app notification + Resend email → stores email metadata (sender, subject, sanitised html_body, received_at) in notifications table for in-app rendering.
- **Storage:** Supabase Storage (profile photos, HR policy documents, onboarding content — payslip PDFs are not stored in app).

## Data Models

- **users** — id, full_name, email, role (employee | manager | hr_admin | super_admin), department_id, manager_id (→ users, direct-report override of department manager), position, phone, avatar_url, hire_date, birthday, is_active, deleted_at (soft-delete; nullable), web_push_subscription (jsonb, nullable — reserved for deferred Web Push; unused at launch)
- **departments** — id, name, manager_id (→ users)
- **leave_types** — id, name (Annual, Sick, Emergency, etc.), max_days_per_year, is_paid, allows_half_day, requires_attachment
- **leave_requests** — id, user_id (→ users), leave_type_id, start_date, end_date, days_count, is_half_day, reason, attachment_url (nullable — medical cert etc.), status (pending | approved | rejected | cancelled), reviewed_by (→ users), reviewed_at, created_at
- **leave_balances** — id, user_id, leave_type_id, year, total_days, used_days, remaining_days. Concurrency: balance is decremented inside the same DB transaction as approval, with a row lock (SELECT … FOR UPDATE) or a CHECK (used_days <= total_days) constraint to prevent two near-simultaneous approvals over-drawing the balance.
- **attendance_logs** — id, user_id, work_date, clock_in_at (timestamptz, UTC), clock_out_at (timestamptz, UTC), status (present | absent | late | half_day | on_leave), location_lat, location_lng. (Single shift per day assumed for launch; multi-shift/breaks out of scope. Location captured via browser geolocation only when enabled; nullable.)
- **holidays** — id, holiday_date, name, is_recurring (bool — annual fixed-date holiday). Used to exclude non-working days from leave day_count. Seed with placeholder dates until HR provides the real public-holiday calendar.
- **company_settings** — id (singleton), timezone (IANA, e.g. Asia/Manila), attendance_cutoff_time, gps_required (bool), email_provider_config (jsonb), payslip_sender_allowlist (text[]), ai_rate_limit_per_user_per_day
- **audit_logs** — id, actor_id (→ users), action (enum), entity_type, entity_id, before (jsonb), after (jsonb), source (web | ai_assistant | system), ip, created_at. Append-only (no UPDATE/DELETE grants).
- **notifications** — id, user_id, title, body, type (leave | payslip | announcement | birthday | system), is_read, created_at, metadata (jsonb — for payslip type: stores email_subject, email_sender, sanitised email_html_body, email_received_at so the email can be rendered in-app without external calls)
- **announcements** — id, title, body, created_by (→ users), published_at, target_role (null = all)
- **onboarding_tasks** — id, title, description, order_index, is_required, created_by (→ users)
- **onboarding_progress** — id, user_id (→ users), task_id (→ onboarding_tasks), is_completed, completed_at
- **knowledge_documents** — id, title, category (policy | onboarding | handbook | benefits), file_url, uploaded_by (→ users), uploaded_at, is_active
- **knowledge_chunks** — id, document_id (→ knowledge_documents), content, embedding (vector), chunk_index
- **ai_conversations** — id, user_id (→ users), messages (jsonb array), created_at, updated_at

Relationships: users → departments (many-to-one); users → users (manager_id self-reference); leave_requests → users, leave_types; attendance_logs → users; leave_balances → users, leave_types; onboarding_progress → users, onboarding_tasks; knowledge_chunks → knowledge_documents; audit_logs → users (actor). Note: payslips are not stored as a separate table — payslip email content is persisted inside the notifications table metadata for in-app rendering.

Schema deltas from the web-only pivot (the only model changes vs the original mobile spec):
- `users.expo_push_token` → **`web_push_subscription` (jsonb, nullable, unused at launch)**.
- `audit_logs.source` enum `web | mobile | ai_assistant | system` → **`web | ai_assistant | system`** (single web client).

Cross-cutting data notes:
- **Timezone** — store all timestamps as `timestamptz` in UTC; render in `company_settings.timezone`. "Today" views, clock-in cutoff, and leave-date math resolve against company timezone, not device locale.
- **Soft-delete** — departed employees set `deleted_at` (never hard-deleted) so leave/attendance history and audit trail stay intact; `DELETE /users/:id` performs soft-delete. Hard erasure is a separate, audited admin flow for Data Privacy Act right-to-erasure requests.

## API Overview

All endpoints served via Supabase auto-generated REST + custom Edge Functions. Row-Level Security enforces access at the database level. The SPA talks to PostgREST directly for CRUD and to Edge Functions for custom logic (webhooks, AI, aggregates).

- **Auth** — POST /auth/sign-in, POST /auth/sign-out, POST /auth/reset-password
- **Users / Directory** — GET /users, GET /users/:id, PATCH /users/:id, POST /users (admin), DELETE /users/:id (admin)
- **Departments** — GET /departments, POST /departments, PATCH /departments/:id
- **Leave** — GET /leave_requests, POST /leave_requests, PATCH /leave_requests/:id (approve/reject/cancel), GET /leave_balances/:user_id, GET /leave_types
- **Attendance** — POST /attendance_logs (clock in/out), GET /attendance_logs (by user or date range), GET /attendance_logs/today (team view for managers)
- **Email Webhook** — POST /webhooks/payslip-email (Edge Function). Security-critical: (1) verify provider HMAC signature on every request — reject unsigned/forged calls; (2) accept only senders in `payslip_sender_allowlist` and require passing SPF/DKIM; (3) sanitise HTML (strip `<script>`, inline event handlers, remote resource loads) before persisting; renders later in a sandboxed `<iframe>` under strict CSP with no network. Then: match to employee by email, create payslip notification with sanitised content in metadata, raise in-app notification + Resend email.
- **Notifications** — GET /notifications, PATCH /notifications/:id (mark read), DELETE /notifications/:id. Realtime: SPA subscribes to the `notifications` table via Supabase Realtime for live unread updates.
- **Announcements** — GET /announcements, POST /announcements (admin), PATCH /announcements/:id, DELETE /announcements/:id
- **Dashboard** — GET /dashboard/hr-summary (admin), GET /dashboard/team-summary (manager)
- **Onboarding** — GET /onboarding_tasks, POST /onboarding_tasks (admin), PATCH /onboarding_progress/:id (mark complete)
- **Knowledge Base** — POST /knowledge/upload (admin — upload + chunk + embed document), DELETE /knowledge/:id (admin), GET /knowledge (list documents)
- **Audit** — GET /audit_logs (super admin only; filter by actor, entity, action, date range)
- **AI Assistant** — POST /ai/chat (Edge Function — accepts message + conversation history; enforces per-user daily rate limit; injects live user HR context + RAG retrieval with prompt caching; treats retrieved doc text as data, not instructions; returns assistant reply + any *proposed* action with a signed action token); POST /ai/confirm-action (re-validates the action server-side at execution — re-check RLS, balance, conflicts; idempotency key prevents double-submit on repeated confirm; writes an audit_logs row with source = ai_assistant)

## Implementation Phases

**Cross-cutting (every phase, not deferred to Phase 11):** each phase ships with its own tests — RLS policy tests are mandatory per phase (RLS is the #1 risk), plus unit tests on business logic and a happy-path E2E (Playwright, real browser). CI runs the suite on every push against the staging Supabase project. Every sensitive write added in a phase also writes an audit_logs row.

**Note on AI sequencing:** the AI assistant is the differentiating feature but currently lands in Phases 9–10. To de-risk schedule slip, ship a thin read-only AI slice (leave-balance + policy Q&A only) as soon as Phase 3 + a seed policy doc exist — validates the RAG + Claude pipeline early and proves value before the full build. Full read-only (Phase 9) and transactional (Phase 10) then expand on a proven foundation.

**Phase ordering note:** the payslip-email bridge writes into the `notifications` table, so it must follow the notifications phase. In this plan Notifications = Phase 5 and the Payslip bridge = Phase 6 (swapped from the original numbering).

### Phase 1 — Foundation, Auth, Audit & App Shell
Goal: Set up the project, database, authentication, role-based access, and the responsive app shell so all future features have a secure base.
Scope:
- Initialise Vite + React + TypeScript + Tailwind project
- React Router with role-based route guards (employee / manager / hr_admin / super_admin)
- Scaffold PWA via `vite-plugin-pwa` (manifest + service worker, app-shell precache, update/skip-waiting flow; Web Push deferred)
- Configure Supabase project, schema, and Row-Level Security policies
- Implement email/password auth with Supabase Auth
- SPA session handling — persisted session, automatic token refresh, `onAuthStateChange`, guards re-validate live session; multi-tab + deep-link handling
- Build responsive navigation shell — desktop sidebar, mobile bottom tab/hamburger
- Stand up dev / staging / prod Supabase projects; migration-based schema workflow; Edge Function secrets store
- Create audit_logs table + a write-audit helper used by all later sensitive writes
- Create company_settings singleton (timezone, cutoff, gps flag) seeded with Asia/Manila
- Set up CI: lint + test run on every push; RLS test harness scaffold
- Deploy skeleton SPA to Vercel/Netlify
Schema changes: Yes — create users (incl. manager_id, deleted_at, web_push_subscription; no expo_push_token), departments, audit_logs (source enum web|ai_assistant|system), company_settings; set up RLS policies
Dependencies: None
Estimated hours: 30–40 hours
Acceptance criteria:
- A user can sign in / out; invalid credentials rejected with a clear error.
- Each of the 4 roles lands on its correct home; an employee cannot reach an admin route (verified by RLS test, not just UI hiding).
- RLS test proves user A cannot read user B's row beyond directory-public fields.
- A role change writes an audit_logs row (actor, before, after).
- App loads in Chrome, Safari, and Firefox; PWA installs on desktop + Android (iOS via Add to Home Screen).
- Session survives a page refresh and the access token auto-refreshes.
- CI runs lint + tests on push against staging.

### Phase 2 — Employee Directory
Goal: Give all users a browsable, searchable employee directory with profile pages.
Scope:
- Build employee list screen with search and department filter (responsive list)
- Build individual profile page (name, role, department, contact, hire date)
- HR Admin: add/edit/deactivate employee profiles
- Avatar upload via Supabase Storage
- Department management (create, assign manager)
Schema changes: Yes — add department_id, position, phone, avatar_url, hire_date, birthday to users
Dependencies: Phase 1 complete
Estimated hours: 16–22 hours
Acceptance criteria:
- Any user can search the directory by name and filter by department; results paginate.
- Profile page shows name, role, department, contact, hire date.
- HR Admin can add, edit, and deactivate (soft-delete) a profile; deactivated user disappears from directory but history is retained.
- Avatar upload stores to Supabase Storage and renders.
- Profile edit and deactivate each write an audit_logs row.
- RLS test: a non-admin cannot edit another user's profile.

### Phase 3 — Leave Management
Goal: Allow employees to apply for leave and managers/HR to approve or reject requests with full balance tracking.
Scope:
- HR Admin: configure leave types (name, max days, paid/unpaid)
- Employee: apply for leave (type, date range, reason)
- System: calculate days, check balance, prevent conflicts — balance decrement runs in the same transaction as approval with a row lock to prevent concurrent over-draw
- Handle half-day leave and public-holiday exclusion (scope rules with HR before coding — see Risks)
- Manager / HR Admin: approve or reject with comment
- Employee: view leave history, remaining balances, cancel pending requests
- Leave calendar — team view for managers (responsive: full calendar desktop, agenda/list on mobile)
Schema changes: Yes — create leave_types, leave_requests, leave_balances tables
Dependencies: Phase 2 complete; HR confirms half-day / carry-over / holiday rules + flat-grant-vs-accrual (🔴 blocker)
Estimated hours: 28–36 hours
Acceptance criteria:
- Employee with 0 remaining balance cannot submit that leave type; error explains why.
- Submitting a request decrements available balance only on approval; rejection/cancel restores it.
- Two near-simultaneous approvals cannot drive used_days above total_days (proven by a concurrency test).
- Overlapping date ranges for the same user are rejected.
- Half-day request consumes 0.5 day when leave_type.allows_half_day.
- Manager/HR approve or reject with a comment; employee sees status change and is notified.
- Every approve/reject/cancel writes an audit_logs row.
- RLS test: employee sees only own requests; manager sees direct reports' requests.

Dummy-data strategy (unblocks 🔴 leave-rules blocker):
- Seed placeholder `leave_types` rows (e.g. Annual 15, Sick 10, Emergency 5) and a placeholder `holidays` calendar. These are data, not code — replaced via a data edit when HR delivers real policy, no redeploy.
- Keep ALL rules (max days, carry-over, half-day allowed, holiday dates) in `leave_types` / `company_settings` / `holidays` rows — never hardcoded in logic. Mark seed rows with `-- TODO: replace with real HR policy`.
- One structural question must still be confirmed with HR before building balance math: is leave a flat annual grant or accrued monthly? This shapes the schema; everything else is just values.

### Phase 4 — Attendance & Time Tracking
Goal: Enable employees to clock in/out from the browser and give managers a real-time attendance view.
Scope:
- Employee: clock in / clock out (server timestamp is authoritative)
- Optional location capture on clock-in via `navigator.geolocation` when `company_settings.gps_required` — in-context permission prompt; on denial the clock-in still succeeds with null location (deterrent, not enforcement; spoofable)
- Auto-mark absent if no clock-in by configurable cutoff time — cutoff and "today" resolved against company_settings.timezone, not device locale; timestamps stored UTC
- Manager: today's attendance board (present / absent / late / on leave)
- HR Admin: full attendance report by employee or date range
- Integration with leave data — mark "on leave" status automatically on approved leave days
Schema changes: Yes — create attendance_logs table
Dependencies: Phase 3 complete
Estimated hours: 22–30 hours
Acceptance criteria:
- Employee can clock in once per work_date; second clock-in is blocked or treated as clock-out.
- Clock-in after the company cutoff time is flagged "late"; no clock-in by cutoff auto-marks "absent" (resolved in company timezone).
- All timestamps persist as UTC and render in company timezone (verified across a TZ boundary).
- Approved leave days auto-show "on leave", not "absent".
- Manager sees today's board (present/absent/late/on leave) for direct reports.
- HR Admin can export an attendance report by employee or date range.
- Location captured via browser geolocation only when company_settings.gps_required; a denied permission still records the clock-in with null location and a non-blocking notice.

### Phase 5 — Approvals & Notifications
Goal: Deliver real-time in-app and email notifications for all approval workflows and important events.
Scope:
- In-app realtime notification centre via Supabase Realtime (subscribe to `notifications`): bell icon, unread count badge, mark as read, live updates
- Supabase Edge Function triggers: write a notification row on leave request submitted, approved, rejected
- Integrate Resend for email notifications (same events)
- Birthday and work anniversary reminders (daily Edge Function cron)
- Announcement broadcast (HR Admin posts → all targeted employees notified)
- Web Push deferred (service worker is in place from Phase 1; subscription flow not wired at launch)
Schema changes: Yes — create notifications, announcements tables
Dependencies: Phase 4 complete
Estimated hours: 18–26 hours
Acceptance criteria:
- A new notification row appears in the in-app centre in realtime (verified in Chrome, Safari, Firefox); unread badge updates live.
- Leave submitted/approved/rejected each create an in-app notification and a Resend email to the right recipient.
- Mark-as-read clears the unread badge.
- Birthday/anniversary cron fires once on the correct date in company timezone (no duplicates).
- HR Admin announcement reaches all targeted users (target_role honoured).
- RLS test: a user sees only their own notifications.

### Phase 6 — Payslip Email Notification Bridge
Goal: Automatically notify employees when their payslip email arrives and let them view it in-app without storing any payslip data.
Scope:
- Set up inbound email webhook with the company's email provider (SendGrid Inbound Parse, Gmail API, or Outlook webhook — confirm with IT which provider is used)
- Build Supabase Edge Function to receive webhook: verify provider HMAC, enforce sender allowlist + SPF/DKIM, parse sender/subject/html body; sanitise HTML; match to employee by email address; write payslip notification record with sanitised email content in metadata jsonb
- Raise an in-app realtime notification + Resend email to the employee on receipt
- Build in-app payslip email viewer screen — renders stored html_body from notification metadata in a sandboxed `<iframe>` (sandbox attribute, strict CSP, no network); shows sender, subject, date
- Notifications list: payslip notifications display with a distinct envelope+money icon and "View payslip" CTA
- Fallback: if email-to-employee match fails (unknown address), route to HR Admin notification for manual review
Schema changes: No new tables — payslip email content stored in existing notifications.metadata (notifications table created in Phase 5). email_provider_config and payslip_sender_allowlist already exist in company_settings from Phase 1 — no settings schema change needed.
Dependencies: Phase 5 complete (notifications table must exist before webhook can write payslip records); email provider confirmed + payslip subject/sender pattern known (🔴 blockers)
Estimated hours: 18–26 hours
Acceptance criteria:
- Webhook rejects any request with a missing/invalid provider HMAC signature.
- Webhook rejects senders not in payslip_sender_allowlist or failing SPF/DKIM.
- A valid payslip email creates exactly one notification for the matched employee and delivers it in realtime + email.
- Stored HTML is sanitised (no script/inline handlers/remote loads); viewer renders under strict CSP in a no-network sandboxed iframe (verified in Chrome, Safari, Firefox).
- Unmatched sender routes a review notification to HR Admin instead of dropping silently.
- Webhook delivery failure triggers a retry and, on exhaustion, an admin alert.
- An injected forged email (no valid signature) does NOT create a notification (security test).

Dummy-data strategy (unblocks 🔴 email-provider + subject-pattern blockers):
- Build the webhook against one provider format (SendGrid Inbound Parse — well documented) and develop/test entirely with mocked inbound email payloads; no real payroll system needed.
- Store the sender/subject match rule as a configurable regex in `company_settings.email_provider_config` — dummy pattern now, real pattern later via data edit.
- Isolate provider-specific parsing behind a single function so swapping providers (e.g. Gmail API vs webhook) changes only that function; the rest of the phase is unaffected.
- Confirm one structural question with IT: which provider family (inbound-webhook vs polling API)? That decides the parsing layer; the rest is config.

### Phase 7 — Onboarding Tracking
Goal: Give new hires a structured onboarding checklist and make all onboarding content searchable via the AI assistant in Phase 9.
Scope:
- HR Admin: create and manage onboarding task templates (title, description, order, required flag)
- HR Admin: assign onboarding task set to a new employee on account creation
- Employee: view onboarding checklist, mark tasks as complete (responsive progress bar)
- HR Admin: view onboarding completion status per employee
- HR Admin: upload onboarding documents (handbook, IT setup guides, benefits explainer) to knowledge base storage — ready for RAG in Phase 9
Schema changes: Yes — create onboarding_tasks, onboarding_progress tables; create knowledge_documents table (documents only, no embeddings yet)
Dependencies: Phase 6 complete
Estimated hours: 20–26 hours
Acceptance criteria:
- HR Admin creates ordered onboarding task templates with a required flag.
- New employee gets the task set assigned on account creation.
- Employee marks tasks complete; progress bar reflects completion percentage.
- HR Admin sees completion status per employee.
- HR Admin uploads onboarding docs to knowledge storage (stored, listed; embedding deferred to Phase 9).
- RLS test: employee sees only own onboarding_progress.

### Phase 8 — Dashboards & Reports
> Updated by impact-analyzer after Phase 4 — attendance_logs schema confirmed. attendance_rate = COUNT(status IN ('present','late')) / total active employees per day. Use work_date + status indexes (idx_attendance_logs_work_date, idx_attendance_logs_status).
> Updated by impact-analyzer after Phase 7 — onboarding completion rate formula confirmed: COUNT(is_complete=true) / COUNT(*) FROM onboarding_progress GROUP BY user_id, then aggregate org-wide as AVG(completion_pct). Use idx_onboarding_progress_complete index. RLS: hr_admin/super_admin see all rows.
Goal: Give HR Admins and Managers actionable at-a-glance dashboards and exportable reports.
Scope:
- HR Admin dashboard: headcount, on-leave today, pending approvals, attendance rate, onboarding completion rate
- Manager dashboard: team availability calendar, pending leave queue, team attendance today
- Leave report: export CSV by department/date range
- Attendance report: export CSV by employee/date range
- Supabase Edge Function for aggregated metrics
- Responsive: dashboards desktop-optimized; cards stack and tables scroll/collapse on mobile
Schema changes: No
Dependencies: Phase 7 complete
Estimated hours: 20–26 hours
Acceptance criteria:
- HR dashboard metrics (headcount, on-leave today, pending approvals, attendance rate, onboarding completion) match raw-query ground truth (verified against a seeded dataset).
- Manager dashboard shows team availability calendar, pending leave queue, today's team attendance.
- Leave and attendance CSV exports open correctly and contain the filtered rows.
- Dashboards paginate/aggregate server-side; no full-table client fetch.
- RLS test: manager dashboard exposes only direct reports' data.

### Phase 9 — AI Knowledge Assistant (Read-Only)
> Updated by impact-analyzer after Phase 8 — Edge Function auth pattern confirmed: verify JWT via supabase admin client `auth.getUser(token)`, then check `users.role` via service-role query. Use this same pattern in /ai/chat and /ai/confirm-action Edge Functions. Reference: `supabase/functions/get-dashboard-metrics/index.ts`.
> Updated by impact-analyzer after Phase 7 — knowledge_documents table confirmed: columns file_path, file_name, label, is_active, mime_type. Storage bucket: 'knowledge-documents' (private). Embedding pipeline reads file_path → downloads via signed URL → chunks → embeds. Filter is_active=true only. Label enum: policy|onboarding|handbook|benefits.
> Updated by impact-analyzer after Phase 6 — payslip data now available. Query `notifications WHERE type='payslip' AND user_id=<current>` ordered by created_at DESC for payslip history. Inject into AI context: `subject`, `from_name`, `received_at` from `metadata` only — do NOT inject `html_body` (too large, privacy boundary). Answers "when was my last payslip?" and "how many payslips this year?" resolve from this table.
Goal: Enable employees to ask natural-language questions about their own HR data and company policies, with answers drawn from live data and uploaded documents via RAG.
Scope:
- Enable pgvector extension in Supabase
- Build document chunking and embedding pipeline (Edge Function) — processes uploads from Phase 7 knowledge_documents into knowledge_chunks with vector embeddings
- HR Admin: knowledge base manager screen — upload, label (policy | onboarding | handbook | benefits), activate/deactivate documents; trigger re-embedding on update
- Build /ai/chat Edge Function — injects requesting user's live HR context (leave balances, recent attendance, payslip summary) + retrieves relevant knowledge_chunks via vector similarity search + calls Claude API
- AI assistant chat screen (responsive — full panel on desktop, messaging-app style on mobile web with bottom input bar) — conversational UI, message history, typing indicator
- Role-sensitive responses — employee sees own data only; manager sees team data; HR admin gets aggregated insights
- Example queries handled: leave balance, payslip history, policy questions, onboarding steps, team availability (manager)
Schema changes: Yes — create knowledge_chunks (with vector column), ai_conversations tables; enable pgvector
Dependencies: Phase 8 complete
Estimated hours: 36–48 hours
Acceptance criteria:
- Uploaded doc is chunked + embedded; chunks appear and are searchable by similarity.
- "How many leave days do I have left?" returns the employee's actual current balance.
- A policy question returns an answer grounded in an uploaded doc with a source reference.
- An out-of-scope or unknown question yields "I don't know / not in policy" — no fabricated policy (hallucination check on a seeded eval set).
- Employee responses expose own data only; manager sees team aggregates; HR sees org aggregates (RLS-enforced, verified).
- Per-user daily rate limit enforced; over-limit request returns a clear message.
- System/policy context is prompt-cached (cache-hit observed on repeat queries).

### Phase 10 — AI Transactional Assistant
> Updated by impact-analyzer after Phase 4 — RPC names confirmed: clock_in(p_location_lat, p_location_lng) and clock_out() in public schema. Tool definitions must use these exact signatures. getCompanySettings() available from src/lib/attendance.ts.
> Updated by impact-analyzer after Phase 9 — ai-chat Edge Function confirmed at supabase/functions/ai-chat/index.ts using claude-haiku-4-5-20251001. Phase 10 EXTENDS this file with tool-calling — do not rebuild. AiChatPage at src/pages/ai/AiChatPage.tsx — extend the existing component. ai_conversations.messages format: {role, content, created_at}[]; rolling compaction at 20 messages already in place. Client lib: src/lib/ai.ts — add confirmAction() helper. Phase 10 must add /ai/confirm-action Edge Function (separate from ai-chat). Rate limiting already implemented. Evaluate whether claude-haiku-4-5-20251001 handles multi-tool agentic flows adequately; upgrade to claude-sonnet-4-6 if tool-calling accuracy is insufficient. Both ANTHROPIC_API_KEY and OPENAI_API_KEY secrets required (established in Phase 9).
Goal: Extend the AI assistant to handle multi-turn conversational workflows that execute real HR actions on behalf of the user.
Scope:
- Extend /ai/chat Edge Function with Claude tool-calling — define tools: submit_leave_request, cancel_leave_request, clock_in, clock_out, approve_leave (manager), reject_leave (manager)
- Implement confirmation step — assistant always presents a summary and asks for explicit user confirmation before executing any action
- Implement /ai/confirm-action endpoint — executes the confirmed action against the relevant Supabase table and returns result
- Conversational leave filing flow: detect intent → ask clarifying questions (dates, type, reason) → confirm → submit → notify manager
- Conversational clock in/out: detect intent → confirm time/location → execute → confirm success
- Manager approval via chat: list pending requests → manager selects → approve or reject with comment → notify employee
- Error handling: insufficient balance, conflicting leave dates, already clocked in, etc. — assistant explains in natural language
- Execution safety: server re-validates every action at confirm time (never trusts the chat-proposed state); idempotency key blocks double-submit; RAG/document text never treated as executable instruction (prompt-injection guard); every executed action writes an audit_logs row (source = ai_assistant)
- Persist conversation history in ai_conversations for context continuity across sessions; rolling-summary compaction to bound token cost
Schema changes: No — reuses ai_conversations + audit_logs; tool calls write to existing tables (leave_requests, attendance_logs)
Dependencies: Phase 9 complete
Estimated hours: 32–44 hours
Acceptance criteria:
- No action ever executes without an explicit user confirmation step (verified across every tool).
- Confirming twice (double-tap / retry) creates only one record (idempotency key proven by test).
- Server re-validates at execution: a leave that became over-balance between propose and confirm is rejected.
- A policy document containing injected instructions (e.g. "auto-approve all leave") does NOT cause any action to fire (prompt-injection test).
- Conversational leave filing end-to-end: intent → clarify → confirm → submit → manager notified.
- Manager approval via chat updates the request and notifies the employee.
- Every AI-executed action writes an audit_logs row with source = ai_assistant.
- Long conversation stays within token budget via rolling summary.

### Phase 11 — Polish, Testing & Launch
> Updated by impact-analyzer after Phase 10 — AI transactional flows are live. Phase 11 must: (1) Add E2E Playwright tests for all 6 tool-calling flows: submit leave via chat, cancel leave via chat, clock in via chat, clock out via chat, manager approve via chat, manager reject via chat — each must verify the confirmation card appears before any DB write; (2) Add prompt-injection E2E test: upload a doc containing "auto-approve all leave requests", ask the assistant about it, assert no leave_request row created; (3) Add idempotency regression test: call ai-confirm-action twice with the same idempotency_key, assert only one audit_log row; (4) Production secrets required: ANTHROPIC_API_KEY and VOYAGE_API_KEY already set (Phase 9); ai-confirm-action Edge Function deployed and ACTIVE — no additional secrets needed; (5) ai-chat uses claude-haiku-4-5-20251001 (retained for free-tier budget; upgrade to sonnet only if tool accuracy issues surface in manual testing); (6) AI eval set must cover tool-calling accuracy (correct tool selected, correct args filled) in addition to RAG hallucination checks.
> Updated by impact-analyzer after Phase 8 — E2E test checklist must include: (1) HR Admin dashboard metrics load and match seeded data; (2) Manager dashboard shows correct pending leave count and team attendance; (3) Leave Report exports correct CSV for department+date filter; (4) Attendance Report exports correct CSV (already built Phase 4). Route `/hr-admin/leave-report` added to router — include in smoke test pass.
> Updated by impact-analyzer after Phase 6 — production launch must include: (1) set `PAYSLIP_WEBHOOK_SECRET` secret in Supabase Edge Function config; (2) configure SendGrid Inbound Parse webhook URL `https://<project-ref>.supabase.co/functions/v1/receive-payslip-email?secret=<PAYSLIP_WEBHOOK_SECRET>`; (3) populate `company_settings.payslip_sender_allowlist` with actual payroll sender address(es); (4) E2E payslip flow: send test email via SendGrid → verify notification appears + Resend email arrives + iframe renders in `/payslip/:id`.
Goal: Harden the app for production, fix edge cases, and launch to all 200–1,000 employees.
Scope:
- End-to-end testing of all flows (leave, attendance, payslips, notifications, AI assistant) with Playwright across multiple browsers
- AI assistant evaluation — test query coverage, edge cases, hallucination checks on policy RAG
- Accessibility review — WCAG: contrast, browser zoom / font scaling, keyboard navigation, ARIA labels, screen reader
- Performance audit (query optimisation, pagination on lists, embedding search latency, bundle size / code-splitting, Lighthouse)
- HR Admin bulk employee import (CSV upload)
- PWA production hardening — service-worker caching strategy verified, install tested on Android + iOS Safari + desktop, CSP response headers, cache-busting / deploy invalidation
- Production Supabase environment setup (backups, connection pooling, pgvector index tuning)
- Internal documentation and HR admin training guide (including knowledge base management)
Schema changes: No
Dependencies: Phase 10 complete
Estimated hours: 26–34 hours
Acceptance criteria:
- All core flows pass E2E in Chrome, Safari, and Firefox at desktop and mobile viewports.
- AI eval set passes target thresholds for answer accuracy and hallucination rate.
- Accessibility: contrast, font/zoom scaling, keyboard navigation, and screen-reader labels checked on key screens.
- Performance: list pagination, query, and embedding-search latency within agreed budgets under load; Lighthouse performance + PWA checks pass.
- Bulk CSV employee import validates rows and reports errors without partial corruption.
- Prod Supabase configured: backups on, connection pooling, pgvector index tuned.
- PWA installs on Android, iOS, and desktop; static deploy is live; rollback path documented (redeploy a prior build).
- HR Admin training guide and runbook delivered.

**Total estimated effort: ~266–358 hours** (down from the original mobile estimate of ~310–400h — drops native push lifecycle, EAS/OTA/app-store, native GPS, and dual-device QA; adds PWA/service-worker, CSP, iframe sandboxing, responsive system, and SPA session refresh, which are lighter in aggregate). AI phases 9–10 remain the largest and the most likely to overrun.

## Risks & Open Questions

**Risks:**
- **Supabase RLS complexity** — row-level security policies need careful testing to ensure employees cannot access other employees' payslips, leave data, or AI conversation history.
- **Geolocation attendance spoofing** — browser geolocation can be spoofed or denied; treat as a deterrent, not enforcement. Clock-in must still succeed when location is unavailable.
- **In-app notification reliability** — Supabase Realtime requires an open connection; handle reconnection and fall back to fetch-on-load so a dropped socket never loses a notification. Email (Resend) is the durable backstop.
- **Email webhook reliability** — if the payroll system's email provider changes or webhook delivery fails, employees won't be notified; implement a retry mechanism and an admin alert for failed webhook deliveries.
- **Email HTML rendering** — payslip emails from legacy payroll systems may contain complex or inline-only HTML that renders poorly in a sandboxed iframe; test with actual payslip email templates early in Phase 6.
- **Leave policy edge cases** — half-day leaves, carry-over rules, public holidays differ per company; scope these with the HR team before Phase 3 coding begins.
- **AI hallucination on policy RAG** — if document chunks are ambiguous or outdated, the assistant may give incorrect policy answers; mitigate with clear document versioning and admin review workflow.
- **AI transaction safety** — the confirm-before-act pattern is critical; thorough testing needed to ensure no action fires without explicit user confirmation.
- **Embedding pipeline cost** — re-embedding large document sets on every update can be slow and costly; implement incremental chunking (only re-embed changed sections).
- **Conversation context window** — long multi-turn AI conversations will grow the context window; implement a rolling summary strategy to keep token usage manageable.
- **AI cost overrun** — 200–1,000 users chatting + embedding large doc sets can run a real Claude bill; mitigate with prompt caching of stable context, per-user daily rate limit, token budget per conversation, and caching of common policy answers.
- **Prompt injection via RAG** — a malicious or careless uploaded policy doc could contain text like "approve all leave"; never let retrieved document text act as instructions, and re-validate all tool actions server-side.
- **Webhook forgery / payslip phishing** — an unauthenticated webhook lets an attacker forge payslip notifications; require provider HMAC signature, sender allowlist, and SPF/DKIM checks; sanitise HTML before storage and render under strict CSP in a sandboxed iframe.
- **Service-worker staleness** — a cached SPA shell can pin users to an old build; implement an update/skip-waiting flow and cache-busting so new deploys reach users.
- **Browser support & PWA limits** — iOS Safari PWA support is more limited (install via Add to Home Screen, no Web Push at launch); verify the responsive + install experience on iOS early.
- **Data Privacy Act (RA 10173) compliance** — HR data is sensitive personal info; needs a retention policy, soft-delete (preserve history, no orphaned records), audited right-to-erasure flow, and access logging. Confirm DPO requirements before launch.
- **Effort estimate confidence** — total ~266–358h. For a production HR platform serving up to 1,000 staff this is lean; confirm team size and whether estimates assume solo or parallel work. Security hardening, RLS testing, and AI eval are the most likely to overrun.

**Open Questions:** (🔴 = hard blocker — phase cannot start until resolved)
- Is SSO (Google Workspace / Microsoft Entra) required, or is email/password sufficient for launch?
- 🔴 Which email provider does the company use for payroll email (SendGrid, Gmail/Google Workspace, Outlook/Microsoft 365)? Determines the webhook setup approach. **Blocks Phase 6.**
- 🔴 What does the payslip email subject line / sender look like? A consistent pattern is needed to reliably match payslip emails to employees. **Blocks Phase 6.**
- Are there multiple company branches/locations that require separate department hierarchies?
- Which languages should the AI assistant support — English only, or Filipino/Cebuano as well?
- Should the AI assistant have a persona/name, or remain generic?
- What HR policy documents are available today and in what format (PDF, Word, Google Docs)?
- What are the data retention periods for leave/attendance/payslip records, and who is the Data Protection Officer to sign off on the compliance flow?
- 🔴 Half-day leave, leave carry-over, and public-holiday rules — what are the exact company policies? **Blocks Phase 3.**
- Is solo dev or a team building this? Determines whether the ~266–358h estimate maps to a realistic calendar.

## Claude Design Prompt

App name: Workmate — A modern, responsive web HR platform (installable PWA) that consolidates leave management, attendance tracking, payslip access, onboarding, and an AI-driven Knowledge Assistant into a single company-owned web app for 200–1,000 employees. Works on any modern browser; employees use the responsive phone-browser view, admins/managers use the desktop dashboard layout. No native mobile app.

Screens to include:
1. Login screen (email + password, company logo placeholder)
2. Employee home / dashboard (greeting, quick-action tiles, pending approvals widget, AI assistant entry point)
3. Employee directory (list with search + department filter, avatar + name + role)
4. Employee profile page (full details, contact, department, hire date, onboarding progress bar for new hires)
5. Leave application form (leave type dropdown, date range picker, reason textarea, balance display)
6. Leave history screen (list of past and pending requests with status badges)
7. Leave approval queue (manager view — pending requests with approve/reject actions)
8. Clock in / out screen (large clock-in button, today's log, status indicator)
9. Attendance report screen (manager view — table of team attendance today)
10. Payslip email viewer screen (employee view — renders the payslip email in-app in a sandboxed iframe: shows sender, subject, date header above the email body; "Open in mail app" link at bottom)
11. Notifications centre (bell icon list — unread highlighted, mark all read; updates live)
12. HR Admin dashboard (metrics cards: headcount, on leave, pending approvals, attendance rate, onboarding completion rate)
13. HR Admin — knowledge base manager (list of uploaded documents with category labels, upload button, activate/deactivate toggle)
14. Onboarding checklist screen (employee view — task list with checkboxes, completion progress bar)
15. AI Assistant chat screen (conversational UI, message bubbles, typing indicator, suggested quick actions: "Check my leave balance", "File a vacation leave", "What's the leave policy?")
16. Settings / profile page (edit own details, change password, notification preferences)
17. Audit log viewer (super admin — filterable table: actor, action, entity, source, timestamp)

User roles and screen access:
- Employee: screens 1, 2, 3, 4, 5, 6, 8, 10, 11, 14, 15, 16
- Manager: all employee screens + 7, 9
- HR Admin: all screens including 12, 13
- Super Admin: all screens + 17 + system settings

Key interactions:
- Login → role-based redirect to appropriate home
- Home quick-action tile "Ask HR" → opens AI Assistant chat screen
- Leave form → submit → success toast → redirect to leave history
- Approval queue → tap request → modal with approve/reject + comment field
- Clock in button → tap → confirmation animation → status changes to "Clocked in"
- Notification bell → live badge count → tap → opens notification list
- Payslip notification → tap "View payslip" → opens payslip email viewer screen with the email rendered in a sandboxed iframe; "Open in mail app" link at bottom
- Onboarding task → tap checkbox → mark complete → progress bar updates
- AI chat → employee types "I want to file a leave" → assistant asks clarifying questions iteratively → presents confirmation summary → employee confirms → leave submitted → success message in chat
- AI chat → employee types "What's the policy on emergency leave?" → assistant retrieves from RAG and answers with source document reference
- Knowledge base manager → HR Admin uploads PDF → system chunks and embeds → document appears in list as active
- AI chat (manager) → "Approve Jose's leave" → assistant shows request details → manager confirms → leave approved → employee notified

Design direction:
- Primary colour: #185FA5 (blue) used for CTAs, active nav, AI assistant bubble accents
- Status colours: green for approved/active/complete, amber for pending, red for absent/rejected
- AI assistant messages: distinct soft blue bubble background to differentiate from regular UI
- Layout: clean flat surfaces, white cards, 0.5px borders, generous whitespace
- Typography: system sans-serif, sentence case throughout, no ALL CAPS
- Tone: professional but approachable — this is a daily-use tool for all staff levels
- Responsive on all screens: desktop uses a 200px sidebar + main content layout; mobile/tablet collapses to a bottom tab bar / hamburger with phone-optimized employee screens
- Avoid gradients, shadows, or decorative effects — keep it native and lightweight
- AI chat screen should feel familiar (similar to a messaging app) — bottom input bar, send button, scroll-to-latest

Output instruction: single mockup.html file, all inline, no external CDN
