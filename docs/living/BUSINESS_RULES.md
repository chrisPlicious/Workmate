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

## Payslip Email Bridge

> Updated: Phase 6 — Payslip Email Notification Bridge

**Trigger:** Inbound email to the payroll recipient address, intercepted via SendGrid Inbound Parse webhook.

**Sender allowlist:** If `company_settings.payslip_sender_allowlist` is non-empty, emails from addresses NOT in the list are silently rejected (returns HTTP 200 to SendGrid — no retry storm). Empty allowlist = accept all senders.

**SPF/DKIM enforcement:** When `company_settings.email_provider_config.strict_auth = true`, emails failing BOTH SPF and DKIM are rejected. Default: off (permissive, allowlist is the primary guard).

**Employee matching:** Matched by `to` email address against `users.email` (active users only). One payslip notification per matching employee.

**Fallback — unknown recipient:** If no active employee matches the `to` address, one `system` notification is created for each active hr_admin user. Body includes the unmatched `to` address for manual investigation.

**HTML sanitization:** Before storage, `html_body` is stripped of: `<script>`, `<iframe>`, `<object>`, `<embed>`, `<form>` tags and content; all `on*` event attributes; all `javascript:` hrefs/srcs. Max stored size: 500 KB.

**Viewer security:** Payslip HTML renders in an `<iframe sandbox="" referrerpolicy="no-referrer">` with a Content-Security-Policy meta tag (`default-src 'none'; style-src 'unsafe-inline'; img-src data:;`). No scripts, no forms, no external network, no parent-frame access.

**RLS:** Payslip notifications follow standard `notifications` RLS — employee sees own rows only. HR Admin cannot read employee payslip `html_body` via the UI (HR admin fallback notifications are `type='system'` with no `html_body`).

**Idempotency:** No deduplication — each inbound webhook call creates a new notification. SendGrid may retry on non-200; the function always returns 200 on processed (rejected or accepted), preventing retries on business-logic rejects.

## Onboarding Tracking

> Updated: Phase 7 — Onboarding Tracking

**Task templates:** Global — one set of `onboarding_tasks` shared across all employees. No per-department templates in Phase 7.

**Auto-assignment — new user:** DB trigger `trg_assign_onboarding_on_new_user` fires on `users INSERT`. Inserts one `onboarding_progress` row per existing task for the new user. `ON CONFLICT DO NOTHING` — safe to call repeatedly.

**Auto-assignment — new task:** DB trigger `trg_assign_task_to_all_users` fires on `onboarding_tasks INSERT`. Inserts one `onboarding_progress` row per active, non-deleted user. `ON CONFLICT DO NOTHING`.

**Completion:** Employee marks own tasks complete/incomplete. `completed_at` is set to server time on complete; cleared on uncomplete. Only the owning employee or hr_admin/super_admin can update a progress row.

**Progress calculation:** `completion_pct = completed_tasks / total_tasks * 100`, rounded to nearest integer. 0% when no tasks assigned.

**RLS:** Employee sees only own `onboarding_progress` rows. HR Admin / Super Admin see all rows. All authenticated users read `onboarding_tasks` (templates are not secret). All authenticated users read active `knowledge_documents`; hr_admin/super_admin read all (including inactive).

**Knowledge documents:** Stored in Supabase Storage bucket `knowledge-documents` (private). Metadata row in `knowledge_documents` table. `is_active = false` hides document from all users except hr_admin/super_admin. Deactivating does NOT delete the file — allows reactivation. Delete removes both storage file and metadata row.

**File constraints:** Max 50 MB. Accepted MIME types: `application/pdf`, `application/msword`, `application/vnd.openxmlformats-officedocument.wordprocessingml.document`, `text/plain`. Enforced at storage bucket level.

**Embeddings:** Deferred to Phase 9. Documents stored now; chunking + vector embedding pipeline built in Phase 9.
