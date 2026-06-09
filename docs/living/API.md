# API Reference
> Maintained by docs-sync agent. Never edit manually during active phases.
> Every update marked: `> Updated: Phase [N] — [reason]`

All endpoints via Supabase PostgREST + RPC functions. RLS enforces access at DB level.

## Leave

### RPC Functions (via `supabase.rpc()`)

**`submit_leave_request(p_leave_type_id, p_start_date, p_end_date, p_is_half_day, p_reason, p_attachment_url)`**
- Auth: any authenticated user
- Returns: `uuid` (new request id)
- Errors: `Insufficient leave balance`, `Overlapping leave request exists`, `No working hours in selected date range`

**`approve_leave_request(p_request_id, p_comment)`**
- Auth: manager or hr_admin (enforced by RLS on the caller's role)
- Returns: void
- Errors: `Request not found or not in pending status`, `Insufficient balance after re-check`

**`reject_leave_request(p_request_id, p_comment)`**
- Auth: manager or hr_admin
- Returns: void

**`cancel_leave_request(p_request_id)`**
- Auth: request owner only
- Returns: void

**`calculate_leave_hours(p_start, p_end, p_half_day)`**
- Stable read-only DB function. Counts business hours (Mon–Fri, excl. holidays).

### REST (via PostgREST)

**`GET /leave_types`** — all authenticated users; active types only by default
**`GET /leave_requests`** — employee: own; manager: direct reports; hr_admin: all
**`GET /leave_balances`** — employee: own; manager: direct reports; hr_admin: all
**`GET /holidays`** — all authenticated users

### Client lib (`src/lib/leave.ts`)

| Function | Description |
|---|---|
| `listLeaveTypes(activeOnly?)` | Fetch leave types |
| `createLeaveType(payload)` | HR admin: create new type |
| `updateLeaveType(id, patch)` | HR admin: update/deactivate type |
| `getMyBalances(year?)` | Current user's balances with leave_type |
| `getUserBalances(userId, year?)` | Manager/admin: any user's balances |
| `upsertLeaveBalance(userId, leaveTypeId, year, entitledHours)` | HR admin: set entitlement |
| `submitLeaveRequest(payload)` | Employee: submit via RPC |
| `approveLeaveRequest(requestId, comment)` | Manager/HR: approve via RPC |
| `rejectLeaveRequest(requestId, comment)` | Manager/HR: reject via RPC |
| `cancelLeaveRequest(requestId)` | Employee: cancel own pending request |
| `getMyLeaveRequests()` | Current user's request history |
| `getPendingApprovalsForReviewer()` | Manager/HR: pending requests to review |
| `getAllLeaveRequests(status?)` | HR admin: all requests |
| `listHolidays(year?)` | Public holidays for a year |
| `calculateLeaveHours(start, end, isHalfDay, holidays)` | Client-side hours preview |

## Attendance

### RPC Functions (via `supabase.rpc()`)

**`clock_in(p_location_lat?, p_location_lng?)`**
- Auth: any authenticated user
- Returns: `uuid` (new attendance_log id)
- Server timestamp is authoritative. Status resolved from company timezone + cutoff time.
- Status: `present` (on time), `late` (after cutoff), `on_leave` (approved leave exists for today)
- Location params optional; null accepted when GPS denied or not required.
- Errors: `Already have an attendance record for today`, `Not authenticated`

**`clock_out()`**
- Auth: any authenticated user
- Returns: void
- Errors: `No clock-in record found for today`, `Already clocked out today`

**`mark_absent_for_today()`**
- Auth: service_role only (Edge Function cron)
- Returns: integer (count of rows inserted)
- Inserts absent rows for active employees with no attendance record and no approved leave today.

### Edge Functions

**`POST /functions/v1/mark-absent`**
- Auth: service_role key (internal — not called from SPA)
- Calls `mark_absent_for_today()`. Scheduled daily after `company_settings.attendance_cutoff_time`.

### REST (via PostgREST)

**`GET /attendance_logs`** — employee: own; manager: direct reports; hr_admin/super_admin: all

### Client lib (`src/lib/attendance.ts`)

| Function | Description |
|---|---|
| `getCompanySettings()` | Fetch company settings singleton |
| `clockIn(lat, lng)` | Employee: clock in via RPC |
| `clockOut()` | Employee: clock out via RPC |
| `getMyTodayLog()` | Current user's attendance record for today |
| `getMyAttendanceHistory(limit?)` | Current user's recent attendance (default 14 days) |
| `getTeamAttendance(date?)` | Manager: direct reports' attendance for a date |
| `getAttendanceReport(params)` | HR admin: filtered attendance by user/date range |
| `formatTime(ts, timezone)` | Format UTC timestamp in company timezone |

## Payslip Email Bridge

> Updated: Phase 6 — Payslip Email Notification Bridge

### Edge Functions

**`POST /functions/v1/receive-payslip-email?secret=<PAYSLIP_WEBHOOK_SECRET>`**
- Auth: query-param `secret` matched against `PAYSLIP_WEBHOOK_SECRET` Edge Function secret
- Content-Type: `multipart/form-data` (SendGrid Inbound Parse format)
- Fields consumed: `from`, `to`, `subject`, `html` (or `text`), `dkim`, `SPF`
- Flow: verify secret → check sender allowlist → sanitize HTML → match employee by `to` email → `create_notification(type='payslip')` → send Resend arrival email
- Fallback: if `to` email matches no active employee, notifies all hr_admin users with type='system'
- Returns: `{ received: true, notification_id? }` or `{ rejected: 'sender_not_allowed' | 'auth_failed' }`

### Notification metadata shape (type = 'payslip')

```json
{
  "from_email": "payroll@company.com",
  "from_name": "Payroll Dept",
  "subject": "Your Payslip - June 2026",
  "html_body": "<sanitized html>",
  "received_at": "2026-06-03T05:00:00.000Z"
}
```

Note: `html_body` is stripped of `<script>`, `<iframe>`, `<form>`, `<embed>`, `on*` handlers, and `javascript:` URLs before storage.

## AI Knowledge Assistant

### Edge Functions

**`POST /functions/v1/embed-document`**
- Auth: JWT (hr_admin / super_admin only)
- Body: `{ document_id: string }`
- Flow: downloads file via signed URL → extracts text (plain text native; PDF via unpdf) → chunks (~1500 chars, 200-char overlap) → deletes existing chunks → calls OpenAI `text-embedding-3-small` (1536 dims) in batches of 20 → inserts `knowledge_chunks` rows
- Returns: `{ document_id, chunks_created }`
- Errors: `Forbidden` (non-admin), `Document not found`, `No text extracted`, `OPENAI_API_KEY not configured`
- Required secret: `OPENAI_API_KEY`

**`POST /functions/v1/ai-chat`**
- Auth: JWT (all authenticated users)
- Body: `{ message: string, conversation_id?: string }`
- Flow: rate-limit check → fetch live HR context (leave balances + leave types + pending requests + today attendance + recent payslips + team pending leave for managers) → embed query via Voyage AI → `match_knowledge_chunks` RPC (cosine similarity, threshold 0.3, top 5) → assemble Claude prompt with 6 tool definitions → call `claude-haiku-4-5-20251001` with system prompt caching → if tool_use block returned, mint idempotency_key and return proposed_action; else return text reply → persist user+assistant turn to `ai_conversations`
- Returns: `{ reply, conversation_id, sources: [{doc_title, doc_label}][], rate_limit_remaining, proposed_action? }`
- `proposed_action` shape: `{ action_type, args, idempotency_key, summary }` — present when Claude calls a tool
- Errors: `Unauthorized`, `429` (daily limit hit), `AI API keys not configured`
- Required secrets: `ANTHROPIC_API_KEY`, `VOYAGE_API_KEY`
- Tools defined: `submit_leave_request`, `cancel_leave_request`, `clock_in`, `clock_out`, `approve_leave` (manager+), `reject_leave` (manager+)

**`POST /functions/v1/ai-confirm-action`**
- Auth: JWT (all authenticated users)
- Body: `{ action_type: string, args: Record<string,unknown>, idempotency_key: string }`
- Flow: auth + role check → idempotency dedup (queries `audit_logs.before @> {idempotency_key}`) → execute action via user-scoped RPC → write `audit_logs` row (source = ai_assistant, before = {idempotency_key}) → return result
- Returns: `{ success: true, message: string, entity_id?: string }`
- Idempotency: if `audit_logs` already contains a row for this actor + idempotency_key, returns cached result without re-executing
- Role guards: `approve_leave` / `reject_leave` require manager, hr_admin, or super_admin; all other actions require any authenticated user
- Errors: `Unauthorized`, `403 Insufficient permissions`, `400 Invalid action_type`, `500` (RPC error propagated in natural language)

### RPC Functions

**`match_knowledge_chunks(query_embedding, match_threshold?, match_count?)`**
- Auth: service_role only (called internally by `ai-chat` Edge Function)
- Returns rows from `knowledge_chunks` joined to `knowledge_documents` ordered by cosine similarity descending
- Only returns chunks where `knowledge_documents.is_active = true`

### REST (via PostgREST)

**`GET /knowledge_chunks`** — all authenticated users (read-only; embedding values excluded from SPA queries)
**`GET /ai_conversations`** — employee: own; hr_admin/super_admin: all

### Client lib (`src/lib/ai.ts`)

| Function | Description |
|---|---|
| `sendChatMessage(message, conversationId?)` | Call ai-chat Edge Function; returns reply + sources + optional proposed_action |
| `confirmAction(request)` | Call ai-confirm-action Edge Function; executes confirmed action with idempotency |
| `getLatestConversation()` | Load most-recent conversation for current user |
| `loadConversation(id)` | Load specific conversation by id |
| `embedDocument(documentId)` | Call embed-doc Edge Function |
| `getChunkCount(documentId)` | Count embedded chunks for a document |

### Client lib (`src/lib/knowledge.ts`) — additions

| Function | Description |
|---|---|
| `getDocumentChunkCount(documentId)` | Count chunks in `knowledge_chunks` for a document |

### AI conversation message schema

```json
{
  "role": "user" | "assistant",
  "content": "string",
  "created_at": "ISO 8601 timestamp"
}
```

Stored as a JSONB array in `ai_conversations.messages`. Rolling compaction retains last 20 messages when history exceeds that limit.

### Client route

**`GET /payslip/:notificationId`** — all authenticated users
- Fetches notification by id directly from `notifications` table (RLS: own row only)
- Renders `metadata.html_body` in `<iframe sandbox="" referrerpolicy="no-referrer">` with CSP meta tag: `default-src 'none'; style-src 'unsafe-inline'; img-src data:;`
- Marks notification as read on load

### company_settings fields used

| Field | Type | Purpose |
|---|---|---|
| `payslip_sender_allowlist` | `text[]` | Emails allowed as payslip senders. Empty = allow all. |
| `email_provider_config` | `jsonb` | `{ "strict_auth": true }` = reject if both SPF and DKIM fail. |

## Onboarding & Knowledge Base

> Updated: Phase 7 — Onboarding Tracking

### REST (via PostgREST)

**`GET /onboarding_tasks`** — all authenticated; ordered by `order_index`
**`GET /onboarding_progress`** — employee: own rows; hr_admin/super_admin: all rows (with task join)
**`GET /knowledge_documents`** — all authenticated: active only; hr_admin/super_admin: all

### Client lib (`src/lib/onboarding.ts`)

| Function | Description |
|---|---|
| `listOnboardingTasks()` | All task templates ordered by order_index |
| `createOnboardingTask(payload)` | HR admin: create template |
| `updateOnboardingTask(id, patch)` | HR admin: edit template |
| `deleteOnboardingTask(id)` | HR admin: delete template |
| `getMyOnboardingProgress()` | Employee: own progress with task join |
| `completeOnboardingTask(progressId)` | Employee: mark complete |
| `uncompleteOnboardingTask(progressId)` | Employee: unmark complete |
| `assignTasksToEmployee(userId)` | HR admin: upsert all tasks for an employee |
| `getEmployeesOnboardingStatus()` | HR admin: all employees + completion % |
| `getEmployeeTaskDetails(userId)` | HR admin: specific employee task list |

### Client lib (`src/lib/knowledge.ts`)

| Function | Description |
|---|---|
| `listKnowledgeDocuments(activeOnly?)` | List documents; default active only |
| `uploadKnowledgeDocument(file, meta)` | HR admin: upload to storage + insert row |
| `toggleKnowledgeDocument(id, isActive)` | HR admin: activate/deactivate |
| `deleteKnowledgeDocument(id, filePath)` | HR admin: remove from storage + delete row |
| `getDocumentDownloadUrl(filePath)` | Get 1-hour signed URL for download |

### DB Triggers (automatic)

**`trg_assign_onboarding_on_new_user`** — on `users INSERT`: assigns all current tasks to new user
**`trg_assign_task_to_all_users`** — on `onboarding_tasks INSERT`: assigns new task to all active users

### Storage bucket

`knowledge-documents` — private, 50MB limit, accepted: PDF, Word (.doc/.docx), plain text

## Dashboards & Reports

### Edge Function (`get-dashboard-metrics`)

**`POST /functions/v1/get-dashboard-metrics`**
- Auth: hr_admin or super_admin (JWT verified via admin client; role checked in `users` table)
- Returns:
  ```json
  {
    "headcount": 42,
    "on_leave_today": 3,
    "pending_approvals": 7,
    "attendance_rate": 85,
    "onboarding_completion_rate": 72
  }
  ```
- Errors: `401 Unauthorized`, `403 Forbidden`
- Notes: Uses service-role key to bypass RLS for org-wide aggregates. Attendance rate = present+late count / active employees × 100 for today. Onboarding completion rate = AVG(per-user completion %) across all users with tasks.

### Client lib (`src/lib/dashboard.ts`)

| Function | Description |
|---|---|
| `getHrDashboardMetrics()` | HR Admin: invoke `get-dashboard-metrics` Edge Function; returns 5 org-wide metrics |
| `getTeamLeaveCalendar(startDate, endDate)` | Manager: approved leave requests in date range for direct-report team (RLS-filtered) |
| `getLeaveReport(params)` | HR Admin: all leave requests filtered by departmentId?, startDate, endDate, status? |

**`getLeaveReport` params:**
```typescript
{
  departmentId?: string   // optional — pre-filters by users in dept
  startDate: string       // inclusive, YYYY-MM-DD
  endDate: string         // inclusive, YYYY-MM-DD (filters on start_date)
  status?: string         // 'all' | 'pending' | 'approved' | 'rejected' | 'cancelled'
}
```
Returns `LeaveReportRow[]` — each row: `id, full_name, department, leave_type, start_date, end_date, days_count, status, reason`.
