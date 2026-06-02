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
