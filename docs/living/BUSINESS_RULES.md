# Business Rules
> Maintained by docs-sync agent. Never edit manually during active phases.
> Every update marked: `> Updated: Phase [N] — [reason]`

## Leave Management

**Unit:** Hours (not days). 1 work day = 8h. Half day = 4h.

**Balance model:** Flat annual grant. Each employee has a `leave_balances` row per `(user_id, leave_type_id, year)`. `entitled_hours` is set by HR Admin at the start of each year.

**Day calculation:** Business hours only — Monday–Friday, excluding public holidays configured in the `holidays` table. Weekends and holidays produce 0 hours.

**Half-day rule:** Allowed only when `leave_types.allows_half_day = true` AND `start_date = end_date`. Always consumes 4h regardless of date.

**Submission:** Employee submits via `submit_leave_request()` RPC. The function:
1. Calculates business hours for the date range.
2. Checks for overlapping pending/approved requests.
3. Locks the balance row (`SELECT … FOR UPDATE`).
4. Rejects if `used_hours + pending_hours + new_hours > entitled_hours`.
5. Inserts the request and increments `pending_hours`.
6. Writes an audit log row.

**Approval:** Manager/HR Admin approves via `approve_leave_request()` RPC. Re-checks balance under row lock before committing — prevents concurrent over-draw. On approval: `used_hours += hours_requested`, `pending_hours -= hours_requested`.

**Rejection/Cancellation:** On reject or employee cancel: `pending_hours -= hours_requested`. Balance is fully restored.

**Overlap rule:** A user cannot have two pending/approved requests with overlapping date ranges. Rejected at submission.

**Status flow:** `pending → approved | rejected | cancelled`. Only `pending` requests can be acted on.

**Audit:** Every submit/approve/reject/cancel writes an `audit_logs` row (action: `leave.submit`, `leave.approve`, `leave.reject`, `leave.cancel`).

**Leave types:** Configured by HR Admin via the Leave Types admin screen (`/hr-admin/leave-types`). Seeded with company values (hours-based, from legacy system):
- Emergency Leave: 22h/year, paid
- Sick Leave: 36h/year, paid, requires attachment
- Vacation Leave: 73h/year, paid

## Attendance

**Single record per day:** One `attendance_logs` row per `(user_id, work_date)`. UNIQUE constraint enforces this. A second clock-in is blocked.

**Server timestamp is authoritative:** `clock_in_at` and `clock_out_at` are set by the database (`now()`), never by the client.

**Status resolution on clock-in:**
1. If an approved leave exists for today → `on_leave`
2. Else if clock-in time (in company timezone) > `company_settings.attendance_cutoff_time` → `late`
3. Otherwise → `present`

**Timezone:** "Today" and all time comparisons resolve against `company_settings.timezone` (default: `Asia/Manila`). All timestamps stored UTC.

**GPS:** When `company_settings.gps_required = true`, the browser requests location on clock-in. If permission is denied, `location_lat` and `location_lng` are stored as null — clock-in still succeeds. GPS is a deterrent, not enforcement (browser location is spoofable).

**Auto-absent:** A daily Edge Function (`mark-absent`) runs after the cutoff time. It inserts an `absent` record for every active employee with no attendance record for today AND no approved leave today.

**Clock-out:** Updates `clock_out_at` on an existing same-day record. Blocked if no clock-in record exists or already clocked out.

**RLS:** Employees see only own records. Managers see direct reports' records. HR Admin / Super Admin see all.

**Audit:** Every `clock_in` and `clock_out` writes an `audit_logs` row (action: `attendance.clock_in`, `attendance.clock_out`).

## Notifications

**Ownership:** No user may insert a notification for themselves or others directly. All writes go through `create_notification()` (service_role only) or the DB triggers `notify_on_leave_change` and `fan_out_announcement`.

**Types:** `leave`, `payslip`, `announcement`, `birthday`, `system`.

**Leave notifications:**
- Leave submitted → manager notified (if `users.manager_id` is set). If no manager, no notification is sent — the approvals page surfaces pending requests anyway.
- Leave approved → employee notified.
- Leave rejected → employee notified (with reviewer comment if present).

**Announcement fan-out:** When an HR Admin inserts an `announcements` row, a DB trigger inserts one `notifications` row per active user matching `target_role` (null = all roles).

**Birthday/anniversary:** A daily Edge Function cron (`birthday-reminders`) calls `create_birthday_reminders()` which inserts birthday and work-anniversary notifications. Idempotent — duplicates for the same user on the same day are skipped.

**RLS:** A user reads only their own `notifications` rows. Users may mark their own notifications as read (`UPDATE is_read`). No direct client INSERT allowed.

**Realtime:** The `notifications` table is in the `supabase_realtime` publication. The SPA subscribes on mount — new rows surface live in the bell badge without polling.

## Announcements

**Who can post:** HR Admin and Super Admin only.

**Targeting:** `target_role = NULL` reaches all active employees. A specific role value (e.g. `'manager'`) restricts delivery to users with that role at announcement creation time. Role changes after posting do not retroactively affect delivered notifications.

**Read-only for recipients:** Employees cannot delete or update announcement notifications. HR Admin can create announcements; no edit or delete flow at launch.
