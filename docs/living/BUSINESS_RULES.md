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
