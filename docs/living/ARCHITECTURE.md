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
| 3 | Phase 3 | 20260602000000_phase3_leave | 🟢 Low | — | leave_types, holidays, leave_requests, leave_balances, RPC functions, RLS |

## Data Model (current)

**users** — id, full_name, email, role, department_id, manager_id, position, phone, avatar_url, hire_date, birthday, is_active, deleted_at, web_push_subscription

**departments** — id, name, manager_id → users

**audit_logs** — id, actor_id, action, entity_type, entity_id, before, after, source, ip, created_at (append-only)

**company_settings** — singleton: timezone, attendance_cutoff_time, gps_required, email_provider_config, payslip_sender_allowlist, ai_rate_limit_per_user_per_day

**leave_types** — id, name, max_hours_per_year, is_paid, allows_half_day, requires_attachment, is_active

**holidays** — id, holiday_date (unique), name, is_recurring

**leave_requests** — id, user_id, leave_type_id, start_date, end_date, hours_requested, is_half_day, reason, attachment_url, status, reviewer_comment, reviewed_by, reviewed_at

**leave_balances** — id, user_id, leave_type_id, year, entitled_hours, used_hours, pending_hours. UNIQUE(user_id, leave_type_id, year). CHECK: used+pending ≤ entitled.

## Key Design Decisions

**Leave unit: hours** — matches company's legacy HR system. 1 day = 8h, half day = 4h. All balance columns use `numeric(7,3)`.

**Concurrency safety** — `submit_leave_request` and `approve_leave_request` use `SELECT … FOR UPDATE` on `leave_balances` to prevent concurrent over-draw. A `CHECK` constraint (`used_hours + pending_hours ≤ entitled_hours`) is the last-resort guard.

**RLS + SECURITY DEFINER RPCs** — leave submit/approve/reject/cancel run as SECURITY DEFINER functions so they can bypass row-level restrictions for the internal transaction, while still enforcing business rules. Direct client UPDATE on `leave_requests` is not granted.

**Flat grant model** — `entitled_hours` is set once per year by HR Admin. No accrual cron needed. A future carry-over feature can add `carry_over_hours` column without breaking existing queries.
