# Changelog

## [Phase 11 — Polish, Testing & Launch] — 2026-06-09

### Added
- Bulk Employee Import (`/hr-admin/bulk-import`) — HR Admins upload a CSV to invite multiple employees at once; client-side CSV parsing, per-row validation with error highlights, sequential import with live status icons, downloadable template
- Playwright E2E test suite (`e2e/`) — auth, leave, attendance, AI chat (all 6 tool-calling flows + prompt injection guard), bulk import; `npm run test:e2e` / `test:e2e:ui`
- `playwright.config.ts` — Chrome, Firefox, Safari, mobile Chrome; `webServer` auto-starts dev server; `E2E_BASE_URL` env var for staging runs
- CSP and security response headers — `public/_headers` (Netlify) and `vercel.json` (Vercel): `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`
- `docs/training/hr-admin-training-guide.md` — HR Admin + Super Admin training guide covering all modules and production ops checklist
- 28 new Vitest unit tests for `src/lib/bulk-import.ts` (parseCSV, validateRow, buildResults, importRow)

### Changed
- Vercel rewrite rule updated to `/myhr/` base path (was catching `/` incorrectly)
- `vercel.json` CSP header added; asset cache path corrected to `/myhr/assets/`
- Accessibility: `aria-label` added to TopBar avatar button (`aria-expanded`, `aria-haspopup`), sign-out `role="menuitem"`, Sidebar nav `aria-label="Main navigation"`, BottomNav `aria-label="Mobile navigation"` + per-link `aria-label`

## [Phase 10 — AI Transactional Assistant] — 2026-06-08

### Added
- `ai-confirm-action` Edge Function — executes confirmed AI-proposed actions (submit leave, cancel leave, clock in/out, approve/reject leave) with idempotency dedup via `audit_logs.before @> {idempotency_key}` and audit trail (source = ai_assistant)
- 6 Claude tool definitions in `ai-chat`: `submit_leave_request`, `cancel_leave_request`, `clock_in`, `clock_out`, `approve_leave`, `reject_leave`
- Confirmation card UI in `AiChatPage` — amber card with action summary, Confirm + Cancel buttons; appears when assistant proposes an action; disabled while confirming; kept visible on error so user can retry
- `ProposedAction`, `ConfirmActionRequest`, `ConfirmActionResponse` types in `src/types/ai.ts`
- `confirmAction()` in `src/lib/ai.ts` — calls `ai-confirm-action` Edge Function
- 10 new tests for confirmation flow (show card, confirm success, cancel, error keeps card, double-send cancels pending, input disabled while confirming, 4 confirmAction unit tests)

### Changed
- `ai-chat` model stays `claude-haiku-4-5-20251001` (free-tier budget constraint; adequate for tool-calling at this scale)
- `ai-chat` HR context now includes leave type IDs (for submit_leave_request), user's pending leave request IDs (for cancel_leave_request), today's clock status, and team pending leave request IDs (for approve/reject)
- `AiChatPage` quick actions updated: "I want to file a leave request" and "Clock me in for today" replace two read-only prompts
- Input/send button disabled while confirm is in progress

## [Phase 9 — AI Knowledge Assistant (Read-Only)] — 2026-06-08

### Added
- `pgvector` extension enabled; `knowledge_chunks` table (vector(1536), HNSW index cosine ops m=16 ef=64) for document embeddings
- `ai_conversations` table — JSONB message array per user, rolling compaction at 20 messages, daily rate limit enforced server-side
- `match_knowledge_chunks` RPC — cosine similarity search (threshold 0.3, top 5) over active knowledge documents
- `embed-document` Edge Function — downloads file via signed URL, extracts text (plain text + PDF via unpdf), chunks (~1500 chars, 200-char overlap, boundary-aware), calls OpenAI `text-embedding-3-small` in batches of 20, upserts `knowledge_chunks` atomically
- `ai-chat` Edge Function — rate-limit check → injects live HR context (leave balances, 7-day attendance, 3 latest payslips; managers get pending team leave) → embeds query → RAG retrieval → `claude-haiku-4-5-20251001` with system prompt caching → persists conversation → returns reply + sources + rate_limit_remaining
- `AiChatPage` (`/ai/chat`) — empty state with 4 quick-action chips, message bubbles (user right/primary, assistant left/blue-50), typing indicator (3-dot CSS bounce), source chips below AI replies, rate limit display in header, new conversation button, Enter-to-send
- `src/lib/ai.ts` — `sendChatMessage()`, `loadConversation()`, `getLatestConversation()`, `embedDocument()`, `getChunkCount()`
- `src/types/ai.ts` — `AiMessage`, `AiConversation`, `AiSourceRef`, `AiChatResponse`, `KnowledgeChunk`, `EmbedDocumentResponse`
- Knowledge Base page (Phase 7 screen): chunk count badge (green "X chunks" / amber "Not embedded") + embed button (brain icon, spinner during embedding, per-doc error display)
- `getDocumentChunkCount()` in `src/lib/knowledge.ts`
- 22 tests: AiChatPage interactions, KnowledgeBasePage embed flow, ai lib unit functions
- Sidebar "AI Assistant" nav item (`auto_awesome`) for all roles; bottom nav "Ask HR" replaces Directory; employee dashboard "Ask HR" quick-action navigates to `/ai/chat`

### Changed
- `src/types/index.ts` re-exports `./ai`
- Router: `/ai/chat` added (lazy-loaded, all authenticated roles)
- Bottom nav manager view: Approvals + Ask HR (was Directory)

## [Phase 8 — Dashboards & Reports] — 2026-06-03

### Added
- `get-dashboard-metrics` Edge Function — org-wide metrics (headcount, on-leave today, pending approvals, attendance rate, onboarding completion rate) served via service-role key for RLS-bypassing aggregation
- HR Admin Dashboard (`/hr-admin/dashboard`) — live metric cards, click-through links to detail pages, Reports + Management quick-link panels
- Manager Dashboard (`/manager/dashboard`) — pending leave queue, team attendance today, 14-day leave calendar for direct reports
- Leave Report page (`/hr-admin/leave-report`) — filter by department / date range / status, results table, CSV export
- `src/lib/dashboard.ts` — `getHrDashboardMetrics()`, `getTeamLeaveCalendar()`, `getLeaveReport()`
- Sidebar: "Leave Report" nav item for hr_admin+

### Changed
- HR Admin Dashboard was a static placeholder → now shows live metrics via Edge Function
- Manager Dashboard was a static placeholder → now shows real team data

## [Phase 7 — Onboarding Tracking] — 2026-06-03

### Added
- `onboarding_tasks` table — global task templates (title, description, category, order_index, is_required)
- `onboarding_progress` table — per-employee task completion tracking (UNIQUE user_id+task_id)
- `knowledge_documents` table — document metadata for HR-uploaded files
- `knowledge-documents` storage bucket — private, 50MB limit, PDF/Word/text
- DB trigger: new user → auto-assigned all current tasks; new task → auto-assigned to all active users
- `OnboardingPage` (`/onboarding`) — employee checklist with progress bar, expandable cards, checkbox complete/uncomplete, Required badge
- `OnboardingManagementPage` (`/hr-admin/onboarding`) — HR Admin task template CRUD + employee completion overview with re-assign
- `KnowledgeBasePage` (`/hr-admin/knowledge-base`) — document upload, label filter chips, activate/deactivate, signed-URL download, delete
- `src/lib/onboarding.ts` + `src/lib/knowledge.ts` — full API layer
- `src/types/onboarding.ts` — TypeScript types for all Phase 7 entities
- Sidebar: "Onboarding" nav item wired to `/onboarding` (employee+); "Onboarding Mgmt" + "Knowledge Base" wired (hr_admin+)

### Changed
- Sidebar "Onboarding" was placeholder `/employee/dashboard` → now `/onboarding`
- Sidebar "Knowledge Base" was placeholder `/hr-admin/dashboard` → now `/hr-admin/knowledge-base`

## [Phase 6 — Payslip Email Notification Bridge] — 2026-06-03

### Added
- `receive-payslip-email` Edge Function — receives SendGrid Inbound Parse webhook, verifies secret, enforces sender allowlist, sanitizes HTML (strips scripts/iframes/forms/on* handlers/javascript: URLs), matches employee by `to` address, writes `notifications` row (type='payslip'), sends Resend arrival email
- Fallback: unmatched recipient emails notify all hr_admin users (type='system') for manual review
- `PayslipViewerPage` (`/payslip/:notificationId`) — in-app payslip viewer; renders payslip HTML in `<iframe sandbox="" referrerpolicy="no-referrer">` with strict CSP meta (`default-src 'none'; style-src 'unsafe-inline'; img-src data:;`); shows sender, subject, received date; marks notification as read on load
- "View payslip" CTA on notification list items when `type='payslip'` and `html_body` present
- Distinct payslip icon on notifications list: `payments` icon with `mail` badge overlay
- Sidebar "Payslips" nav item wired to `/notifications` (was placeholder `/employee/dashboard`)

### Changed
- `send-notification-email` already skips `type='payslip'` (stub from Phase 5); payslip Resend email now handled by `receive-payslip-email` directly
- `notifications.type` check constraint already included 'payslip' from Phase 5 — no schema change needed

## [Phase 5 — Approvals & Notifications] — 2026-06-02

### Added
- Real-time notification centre (`/notifications`) — bell icon with live unread badge, mark-as-read per item, mark-all-as-read
- `NotificationsContext` — shared unread count across bell and page; Supabase Realtime subscription increments badge on new INSERT
- Leave workflow auto-notifications: manager notified on employee leave submission; employee notified on approval or rejection (with reviewer comment)
- Announcement broadcast (`/hr-admin/announcements`) — HR Admin posts to all users or a specific role; DB trigger fans out one notification per targeted employee
- Birthday and work-anniversary notifications via `birthday-reminders` Edge Function (daily cron, `01:00 UTC`)
- Transactional email via Resend (`send-notification-email` Edge Function, triggered by Database Webhook on `notifications` INSERT)
- `notifications` table (RLS: own rows only; Realtime enabled)
- `announcements` table (RLS: all read; hr_admin/super_admin write)
- `create_notification()` DB function (service_role only — no client forgery)
- Sidebar "Notifications" link for all users; "Announcements" link for hr_admin+

### Changed
- TopBar bell icon replaced placeholder with live `NotificationBell` component

## [Phase 4 — Attendance & Time Tracking] — 2026-06-02

### Added
- Clock in/out screen (`/attendance`) — large action button, today's status badge, clock times, recent history table
- Server-authoritative timestamps: `clock_in_at` and `clock_out_at` set by DB `now()`, never by client
- Status auto-resolved on clock-in: Present (on time), Late (after cutoff), On Leave (approved leave day)
- Optional GPS capture via `navigator.geolocation` when `company_settings.gps_required`; denial shows non-blocking notice, clock-in still succeeds
- Team Attendance board (`/attendance/team`) for managers — date picker, status summary chips, per-employee table
- Attendance Report page (`/hr-admin/attendance-report`) for HR Admin — employee + date range filter, CSV export
- `mark-absent` Edge Function — daily cron auto-marks absent employees after cutoff
- `attendance_logs` table with UNIQUE(user_id, work_date) constraint
- `clock_in()`, `clock_out()`, `mark_absent_for_today()` RPC functions

### Changed
- Sidebar "Attendance" nav link wired to `/attendance` (was placeholder)
- Sidebar added "Team Attendance" (`/attendance/team`) for manager+
- Sidebar added "Attendance Report" (`/hr-admin/attendance-report`) for hr_admin+
- Bottom nav "Clock" item links to `/attendance`
- Employee dashboard Clock-in quick-action navigates to `/attendance`

## [Phase 3 — Leave Management] — 2026-06-02

### Added
- Leave application form with leave type dropdown, date range, half-day toggle, hours preview, and balance sidebar
- Leave history screen with balance cards (entitled/used/pending/remaining) and request status table with cancel
- Leave approvals queue for managers/HR — review modal with approve/reject + comment
- HR admin leave type configuration — create, edit, activate/deactivate leave types
- `leave_types`, `leave_requests`, `leave_balances`, `holidays` tables with full RLS
- Atomic RPC functions for submit/approve/reject/cancel with row-lock concurrency safety

### Changed
- Leave balance unit is **hours** (not days) — matches company legacy system (Emergency: 22h, Sick: 36h, Vacation: 73h)
- Sidebar "Leave" nav link wired to `/leave` (was placeholder pointing to dashboard)
- Employee dashboard "Apply leave" quick-action card navigates to `/leave/apply`

## [Phase 2 — Employee Directory] — 2026-06-02

### Added
- Employee directory with card grid, search, department filter, sort, pagination
- Individual profile pages with bento grid layout
- Avatar upload via Supabase Storage
- HR Admin add/edit/deactivate employee, department create/edit with manager assignment
- admin-invite-user Edge Function for employee invitation via email

### Changed
- "Message" button on directory cards omitted (deferred to Phase 5 — would mislead users)

## [Phase 1 — Foundation, Auth, Audit & App Shell] — 2026-06-01

### Added
- Vite + React + TypeScript + Tailwind SPA
- Supabase Auth (email/password), role-based route guards
- Responsive app shell: 200px sidebar (desktop), bottom nav (mobile)
- PWA via vite-plugin-pwa — manifest, service worker, update/skip-waiting flow
- audit_logs table + write_audit helper (append-only)
- company_settings singleton seeded with Asia/Manila timezone
- CI: lint + test on every push
