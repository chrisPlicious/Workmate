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

## Notifications

### RPC Functions

**`create_notification(p_user_id, p_title, p_body, p_type?, p_metadata?)`**
- Auth: service_role only (internal — not callable from SPA)
- Returns: `uuid` (new notification id)
- Called by DB triggers and Edge Functions to write notification rows.

**`create_birthday_reminders()`**
- Auth: service_role only (Edge Function cron)
- Returns: integer (count of notifications created)
- Inserts birthday and work-anniversary notifications for today (company timezone). Idempotent.

### DB Triggers

**`trg_leave_request_notify`** — AFTER INSERT OR UPDATE on `leave_requests`
- INSERT: notifies employee's manager (if set) of new leave request.
- UPDATE: notifies employee when status changes to `approved` or `rejected`.

**`trg_announcement_fanout`** — AFTER INSERT on `announcements`
- Inserts one `notifications` row per active user matching `target_role` (null = all).

### REST (via PostgREST)

**`GET /notifications`** — own rows only (RLS); ordered by `created_at DESC`; limit 50
**`PATCH /notifications/:id`** — mark as read (own rows only)

**`GET /announcements`** — all authenticated users
**`POST /announcements`** — hr_admin / super_admin only

### Edge Functions

**`POST /functions/v1/send-notification-email`**
- Triggered by Database Webhook on `notifications` INSERT (configure in Supabase dashboard).
- Accepts `{ record: { id } }` (webhook shape) or `{ notification_id }` (direct call).
- Fetches notification + user email; sends via Resend API.
- Skips `payslip` type — Phase 6 owns payslip email delivery.

**`POST /functions/v1/birthday-reminders`**
- Auth: service_role key (internal cron)
- Calls `create_birthday_reminders()`.

### Client libs

**`src/lib/notifications.ts`**

| Function | Description |
|---|---|
| `listNotifications()` | Current user's notifications, newest first, limit 50 |
| `getUnreadCount()` | Count of unread notifications for current user |
| `markNotificationRead(id)` | Mark single notification as read |
| `markAllNotificationsRead()` | Mark all unread as read for current user |
| `subscribeToNotifications(userId, onNew)` | Supabase Realtime subscription — fires `onNew` on INSERT |

**`src/lib/announcements.ts`**

| Function | Description |
|---|---|
| `listAnnouncements()` | All announcements newest first |
| `createAnnouncement(payload)` | HR admin: post new announcement |
