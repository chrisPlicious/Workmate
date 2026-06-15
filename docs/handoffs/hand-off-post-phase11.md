# Handoff — Post-Phase 11: Leave Overhaul & CEO Role
> Location: docs/handoffs/hand-off-post-phase11.md
> Generated: 2026-06-15
> Status: ⚠️ IN PROGRESS — 7 test regressions blocking stable pass

---

## Summary

Post-launch enhancements delivered after all 11 original phases. Three major features: a multi-stage leave approval chain (draft → HR checker → manager checker → CEO final approval), time-windowed leave requests replacing the half-day boolean with `start_time`/`end_time` inputs and per-hour calculation with lunch deduction, and a Leave Credits management grid for HR admins. Supporting changes: CEO role added to the auth enum and router, clickable notifications with intelligent routing, and full AI assistant (ai-chat + ai-confirm-action) updates for the new leave model. Seven Vitest tests are currently failing due to UI regressions in the notifications and AI confirmation tests — these block a clean pass.

---

## Schema Changes

Risk Level: 🟡 Medium

### Migration: `20260610000001_submit_leave_for_employee.sql`
- Added `submit_leave_request_for_employee` RPC (initial version, half-day boolean signature)
- Superseded by later migrations

### Migration: `20260615000000_leave_multistage_approval.sql`
- `ALTER TYPE user_role ADD VALUE 'ceo'`
- `leave_requests.status` constraint expanded from 4 to 7 values: `draft`, `pending_checker1`, `pending_checker2`, `pending_approver`, `approved`, `rejected`, `cancelled`
- `leave_requests.status` default changed to `'draft'`
- Data migration: existing `'pending'` rows remapped to `'pending_checker1'`
- New columns: `checker1_by uuid`, `checker1_at timestamptz`, `checker1_comment text`, `checker2_by uuid`, `checker2_at timestamptz`, `checker2_comment text`
- Rewrote RPCs: `submit_leave_request` (draft-only, no balance hold), `submit_leave_request_for_employee` (auto-endorses Checker 1, manager routing), `approve_leave_request` (stage-aware), `reject_leave_request` (stage-aware), `cancel_leave_request` (draft-aware balance restore)
- New RPC: `endorse_leave_request` (owner endorses own draft; holds balance; routes by filer's role)
- New RPC: `get_pending_approvals` (role-scoped: hr_admin→checker1, manager→checker2, ceo→approver, super_admin→all)
- Rewrote trigger `notify_on_leave_change`: drafts silent; fan-out to hr_admin at checker1; notify manager at checker2; fan-out to ceo/super_admin at pending_approver; notify employee on approved/rejected
- RLS `leave_requests_select` extended to include `ceo` role

### Migration: `20260615120000_leave_time_window.sql`
- `leave_requests.start_time time`, `leave_requests.end_time time` (nullable, back-compat)
- `leave_types.date_direction text NOT NULL DEFAULT 'any'` CHECK (`'past'`/`'future'`/`'any'`)
- Seed: Sick Leave → `'past'`, Emergency Leave → `'past'`, Vacation Leave → `'future'`
- Dropped old boolean signature: `calculate_leave_hours(date, date, boolean)`
- New signature: `calculate_leave_hours(date, date, time, time)` — raw hours minus 1-hour lunch overlap [12:00–13:00], capped at 8h/day, skips weekends and holidays
- Rewrote `submit_leave_request` with `p_start_time`/`p_end_time` params and `date_direction` guard
- Rewrote `submit_leave_request_for_employee` with time params, `date_direction` guard, all existing logic preserved (overlap check, balance lock, manager routing, pending_hours hold, checker1 auto-completion)

Reversible: ⚠️ Partially — `ALTER TYPE ADD VALUE` is irreversible in Postgres without recreating the enum; column additions are reversible; RPC rewrites are reversible.
Human Acknowledgment: Required before applying to production

---

## Implementation

Files Created:
- `src/pages/hr-admin/LeaveCreditsPage.tsx` — Inline-editable leave balance grid; HR admin sets `entitled_hours` per employee per leave type per year; click-to-edit cell with commit on blur/enter, cancel on Escape
- `supabase/migrations/20260610000001_submit_leave_for_employee.sql` — Initial HR-file-for-employee RPC (superseded)
- `supabase/migrations/20260615000000_leave_multistage_approval.sql` — Full multi-stage approval migration (8 RPCs + trigger + RLS)
- `supabase/migrations/20260615120000_leave_time_window.sql` — Time-window leave migration (3 RPCs rewritten, 2 schema additions)

Files Modified:
- `src/types/leave.ts` — `LeaveStatus` union expanded to 7 values; `LeaveType` adds `date_direction`; `LeaveRequest` adds `start_time`, `end_time`, `checker1_*`, `checker2_*`; `LeaveRequestWithRelations` adds `checker1`/`checker2` relation shapes; `STATUS_LABELS` and `STATUS_COLORS` updated for all new statuses
- `src/types/index.ts` — Re-exports updated
- `src/lib/leave.ts` — Added `endorseLeaveRequest`, `getAllBalancesForYear`, `upsertLeaveBalance`; updated `submitLeaveRequest` to pass `start_time`/`end_time`; updated `submitLeaveRequestForEmployee` similarly; `getMyLeaveRequests` and approval functions updated for new status values
- `src/pages/leave/LeaveApplicationPage.tsx` — Replaced half-day checkbox with `start_time`/`end_time` time inputs; added `dateBoundsFor` helper enforcing `date_direction`; uses `canSubmit` constant for submit button disabled state
- `src/pages/leave/LeaveHistoryPage.tsx` — Status column shows `checker1`/`checker2` approver names; action column is status-driven: draft → Endorse + Cancel buttons; pending_* → Withdraw button; finalized → no actions; `handleEndorse` with confirmation dialog
- `src/pages/leave/LeaveApprovalsPage.tsx` — Stage-aware approve/reject calls; displays which stage each request is at
- `src/pages/hr-admin/FileLeaveForEmployeePage.tsx` — Migrated to time-based inputs; `date_direction` constraints on date inputs; `canSubmit` constant
- `src/pages/hr-admin/EmployeeLeavePickerPage.tsx` — Imports `dateBoundsFor` helper
- `src/pages/hr-admin/OnboardingManagementPage.tsx` — Minor refactor
- `src/pages/notifications/NotificationsPage.tsx` — `getNotificationLink` routes leave notifications to `/leave/approvals` (pending actions) or `/leave`; payslip → `/payslip/:id`; announcement → `/notifications`; rows are clickable with hover state; "View payslip" button replaced with `<span>` link hint
- `src/pages/auth/LoginPage.tsx` — Added `ceo: '/super-admin/dashboard'` to `ROLE_HOME`
- `src/router/index.tsx` — Added `ceo: '/super-admin/dashboard'` to `ROLE_HOME`; added `/hr-admin/leave-credits` route with `LeaveCreditsPage` lazy import
- `src/components/layout/Sidebar.tsx` — Added "Leave Credits" nav item under HR Admin section
- `src/components/layout/AppShell.tsx` — Minor layout update
- `src/components/layout/TopBar.tsx` — Minor update
- `src/components/layout/BottomNav.tsx` — Minor update
- `src/components/ai/ChatWidget.tsx` — Bug fix: prevent render on AI chat page itself
- `src/tests/leave/leave.test.tsx` — Updated fixtures and tests for multi-stage statuses, time-window fields, endorse action
- `src/types/ai.ts` — Updated for time-window leave submission tool schema
- `supabase/functions/ai-chat/index.ts` — `LeaveType` interface adds `date_direction`; system prompt updated with time-window model and date direction documentation; `submit_leave_request` and `submit_leave_request_for_employee` tool schemas updated for `start_time`/`end_time`; leave types context formatting shows `date_direction`
- `supabase/functions/ai-confirm-action/index.ts` — Passes `start_time`/`end_time` to both leave RPCs; added `endorse_leave_request` action handling
- `index.html` — Minor update
- `public/login.jpg` — Replaced login background image (`login.png` → `login.jpg`)
- `DESIGN.md`, `PRODUCT.md`, `README.md` — Documentation updates

Tasks Completed:
- Multi-stage leave approval: draft → pending_checker1 (HR) → pending_checker2 (manager) → pending_approver (CEO) → approved/rejected
- `endorse_leave_request` RPC: owner endorses own draft; validates balance/overlap; holds pending_hours; routes based on filer's role (employee→checker1, hr_admin→pending_approver, ceo→auto-approved)
- `get_pending_approvals` RPC: role-scoped queue (hr_admin sees checker1, manager sees their direct reports at checker2, ceo/super_admin see final stage)
- Stage-aware `approve_leave_request` and `reject_leave_request` with per-stage authorization
- `cancel_leave_request` handles both draft (no balance restore) and pending (restores pending_hours)
- Multi-stage notification trigger: fan-out to all hr_admins at checker1, direct manager at checker2, all ceo/super_admin at pending_approver
- CEO role: added to `user_role` enum, `ROLE_HOME`, router, RLS select policy
- Time-window leave: `start_time`/`end_time` on all leave submission paths; lunch deduction (12:00–13:00 overlap); `date_direction` per leave type enforced at RPC level and frontend
- Leave Credits management page for HR admin (`/hr-admin/leave-credits`): inline-editable `entitled_hours` grid, year selector, upsert on blur
- Clickable notifications: `getNotificationLink` maps notification type+action to deep link; full-row click handler; hover styling
- AI assistant (ai-chat + ai-confirm-action) updated for time-window leave model

Tasks Blocked:
- **7 Vitest test regressions** — require fixing before stable pass:
  - `src/tests/notifications/notifications.test.tsx` (1 failure): `NotificationsPage — payslip CTA > shows "View payslip" CTA for payslip notification with html_body` — test looks for `getByRole('button', { name: /view payslip/i })` but the CTA is now a `<span>`, not a `<button>`
  - `src/tests/ai/ai.test.tsx` (6 failures): All in `AiChatPage — confirmation flow` — confirmation card rendering, confirmAction call, cancel button, error state, input disabled state, message-while-pending cancellation. Likely broken by AI chat or confirm-action interface changes

---

## Test Results

| Type | Total | Passed | Failed | Skipped |
|---|---|---|---|---|
| Unit/Component (Vitest) | 211 | 204 | 7 | 0 |
| E2E (Playwright) | 37 written | — | — | Runtime (needs server + E2E_* creds) |

Failed tests:

| File | Test | Root Cause |
|---|---|---|
| `notifications.test.tsx` | `shows "View payslip" CTA for payslip notification with html_body` | CTA refactored from `<button>` to `<span>` — test uses `getByRole('button')` |
| `ai.test.tsx` | `shows confirmation card when proposed_action returned` | AI confirmation flow UI change |
| `ai.test.tsx` | `calls confirmAction and shows success message on confirm` | AI confirmation flow UI change |
| `ai.test.tsx` | `cancel button dismisses confirmation card` | AI confirmation flow UI change |
| `ai.test.tsx` | `shows error message and keeps confirm card if confirmAction throws` | AI confirmation flow UI change |
| `ai.test.tsx` | `sending new message while pending action cancels the pending action` | AI confirmation flow UI change |
| `ai.test.tsx` | `input and send button disabled while confirming` | AI confirmation flow UI change |

---

## Downstream Impact

No formal phase gates remain (Phase 11 was final). These features extend the production system beyond the original 11-phase scope.

High-impact flags:
- **Test regressions:** 7 tests failing — fix notifications test (`getByRole('button')` → `getByText` or query for `<span>`) and diagnose AI chat confirmation flow tests before next commit
- **`calculate_leave_hours` signature break:** Any code still calling the 3-argument `(date, date, boolean)` version will fail at runtime — the old signature was dropped by migration `20260615120000`. Verify no legacy callers remain.
- **CEO role in production:** `ALTER TYPE ADD VALUE 'ceo'` is applied. Any super_admin can now be assigned `role = 'ceo'` — ensure this is intentional before seeding production users.
- **`date_direction` enforcement is at RPC level:** Frontend also enforces constraints, but the single source of truth is the DB check. Confirm all leave type seeds (including custom ones added after go-live) have the correct `date_direction` value.
- **Playwright E2E:** Leave flow tests need updates for the new two-step submit→endorse pattern; AI chat tests need `start_time`/`end_time` in tool-calling flows.

---

## Documentation Updated

- `README.md`: Updated
- `DESIGN.md`: Updated
- `PRODUCT.md`: Updated
- `docs/living/FEATURES.md`: Not yet updated — should add multi-stage approval, time-window leave, and Leave Credits sections
- `docs/living/BUSINESS_RULES.md`: Not yet updated — approval chain rules should be documented
- `docs/living/API.md`: Not yet updated — new RPCs (`endorse_leave_request`, `get_pending_approvals`) not documented

---

## Deviations & Changes

| Item | Category | Reason |
|---|---|---|
| Half-day boolean removed from all leave submission paths | Breaking change | Replaced by `start_time`/`end_time` time-window model; `is_half_day` column kept in DB for back-compat but always set to `FALSE` in new RPCs |
| `submit_leave_request` no longer holds balance immediately | Behavior change | Balance hold deferred to `endorse_leave_request`; drafts are free — this is intentional per the draft-save pattern |
| "View payslip" CTA changed from `<button>` to `<span>` | UI change | Unified click-to-navigate pattern across all notification rows; broke 1 Vitest test |
| CEO leave auto-approved on endorse | Design decision | CEO endorsing own draft goes directly to `approved` status, per plan assumption |
| HR/super_admin own leave skips both checkers | Design decision | On endorse, goes directly to `pending_approver` (CEO stage) |
| `20260610000001_submit_leave_for_employee.sql` superseded | Redundant migration | This migration's function was fully replaced by the two subsequent migrations; it remains in migration history but its RPC signature is no longer active |

---

## Manual Test Cases

| | ID | What to verify |
|---|---|---|
| | MP-1 | Log in as employee → apply leave → form shows Start Time / End Time inputs (not half-day checkbox); set 09:00–17:00 → hours display 7h (8h raw - 1h lunch). |
| | MP-2 | Submit leave → status shows "Draft" in history; no balance deduction yet; Endorse button visible. |
| | MP-3 | Click Endorse → confirmation dialog warns balance will be reserved → confirm → status changes to "Awaiting HR"; pending hours updated in balance card. |
| | MP-4 | Log in as hr_admin → Leave Approvals page shows the endorsed request at Checker 1 stage → click Approve → status advances to "Awaiting Manager" (if employee has a manager) or "Awaiting CEO" (if no manager assigned). |
| | MP-5 | Log in as manager → Leave Approvals page shows the request at Checker 2 stage (only if the employee's `manager_id` points to this user) → Approve → status advances to "Awaiting CEO". |
| | MP-6 | Log in as CEO or super_admin → Leave Approvals shows request at Awaiting CEO stage → Approve → status becomes "Approved"; employee balance shows hours moved from pending to used. |
| | MP-7 | Log in as employee → cancel a "Awaiting HR" request → status becomes "Cancelled"; pending hours restored in balance card. |
| | MP-8 | Log in as employee → cancel a Draft request → status becomes "Cancelled"; no balance change (hours were never held). |
| | MP-9 | Try to apply Vacation Leave with a past start date → form date picker is restricted; submit blocked by RPC with error "This leave type can only be filed for today or future dates". |
| | MP-10 | Try to apply Sick Leave with a future start date → blocked by RPC with error "This leave type can only be filed for past or today dates". |
| | MP-11 | Log in as hr_admin → navigate to /hr-admin/leave-credits → grid shows all employees × all leave types × entitled/used/pending/balance columns; click an entitled cell → type new value → press Enter → cell saves; refresh → value persisted. |
| | MP-12 | Log in as employee → navigate to /hr-admin/leave-credits → redirected to /unauthorized. |
| | MP-13 | File leave as hr_admin on behalf of employee → request skips Checker 1 (auto-endorsed) and appears at Checker 2 (if employee has manager) or Awaiting CEO stage immediately. |
| | MP-14 | Log in as CEO → navigate from login → redirected to /super-admin/dashboard (not /unauthorized). |
| | MP-15 | As manager: receive leave notification at Checker 1 approval → click notification → navigates to /leave/approvals. As employee: receive "Approved" notification → click → navigates to /leave. |

---

## Phase Status

Status: ⚠️ IN PROGRESS

Blockers:
- 7 Vitest test failures (notifications + AI chat confirmation flow) must be fixed before this can be marked stable
- `docs/living/FEATURES.md`, `BUSINESS_RULES.md`, `API.md` not yet updated with post-Phase 11 additions
- 15 manual test cases above require human verification
