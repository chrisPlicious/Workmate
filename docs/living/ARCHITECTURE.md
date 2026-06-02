# Architecture
> Maintained by docs-sync agent. Never edit manually during active phases.
> Every update marked: `> Updated: Phase [N] — [reason]`

## Stack

- **Frontend:** Vite + React + TypeScript SPA, React Router, Tailwind CSS
- **Backend:** Supabase (PostgreSQL, PostgREST, Auth, Storage, Edge Functions)
- **PWA:** vite-plugin-pwa (Workbox)
- **Hosting:** Vercel/Netlify (SPA) + Supabase (backend)

## Schema Migration History

| # | Phase | Migration | Risk | Applied | Notes |
|---|---|---|---|---|---|
| 1 | Phase 1 | 20260601000000_phase1_foundation | 🟢 Low | ✅ 2026-06-01 | users, departments, audit_logs, company_settings, RLS, triggers |
| 2 | Phase 2 | 20260601000001_phase2_directory | 🟢 Low | ✅ 2026-06-02 | FTS index on users, avatars storage bucket + RLS policies |
| 3 | Phase 3 | 20260602000000_phase3_leave | 🟢 Low | ✅ 2026-06-02 | leave_types, holidays, leave_requests, leave_balances, RPC functions, RLS |
| 4 | Phase 4 | 20260602000001_phase4_attendance | 🟢 Low | — | attendance_logs, clock_in/clock_out/mark_absent_for_today RPCs, RLS |

## Data Model (current)

**users** — id, full_name, email, role, department_id, manager_id, position, phone, avatar_url, hire_date, birthday, is_active, deleted_at, web_push_subscription

**departments** — id, name, manager_id → users

**audit_logs** — id, actor_id, action, entity_type, entity_id, before, after, source, ip, created_at (append-only)

**company_settings** — singleton: timezone, attendance_cutoff_time, gps_required, email_provider_config, payslip_sender_allowlist, ai_rate_limit_per_user_per_day

**leave_types** — id, name, max_hours_per_year, is_paid, allows_half_day, requires_attachment, is_active

**holidays** — id, holiday_date (unique), name, is_recurring

**leave_requests** — id, user_id, leave_type_id, start_date, end_date, hours_requested, is_half_day, reason, attachment_url, status, reviewer_comment, reviewed_by, reviewed_at

**leave_balances** — id, user_id, leave_type_id, year, entitled_hours, used_hours, pending_hours. UNIQUE(user_id, leave_type_id, year). CHECK: used+pending ≤ entitled.

**attendance_logs** — id, user_id, work_date (date), clock_in_at (timestamptz), clock_out_at (timestamptz), status (present|absent|late|half_day|on_leave), location_lat, location_lng. UNIQUE(user_id, work_date). No direct client INSERT/UPDATE — use clock_in/clock_out RPCs.

## Key Design Decisions

**Leave unit: hours** — matches company's legacy HR system. 1 day = 8h, half day = 4h. All balance columns use `numeric(7,3)`.

**Concurrency safety** — `submit_leave_request` and `approve_leave_request` use `SELECT … FOR UPDATE` on `leave_balances` to prevent concurrent over-draw. A `CHECK` constraint (`used_hours + pending_hours ≤ entitled_hours`) is the last-resort guard.

**RLS + SECURITY DEFINER RPCs** — leave submit/approve/reject/cancel run as SECURITY DEFINER functions so they can bypass row-level restrictions for the internal transaction, while still enforcing business rules. Direct client UPDATE on `leave_requests` is not granted.

**Flat grant model** — `entitled_hours` is set once per year by HR Admin. No accrual cron needed. A future carry-over feature can add `carry_over_hours` column without breaking existing queries.

**Server-authoritative timestamps** — `clock_in_at` / `clock_out_at` are set by `now()` inside SECURITY DEFINER RPCs. Clients cannot forge times.

**mark_absent_for_today() — service_role only** — the absent-marking function is revoked from `authenticated` and granted only to `service_role`. The Edge Function `mark-absent` holds the service role key and is the sole caller. No client-side path to mark another user absent.

**GPS as deterrent** — browser geolocation is spoofable; captured for audit trail only. Clock-in never fails due to a denied geolocation permission.
