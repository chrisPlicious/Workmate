# Operations
> Maintained by docs-sync agent. Never edit manually during active phases.
> Every update marked: `> Updated: Phase [N] — [reason]`

## Edge Functions

### mark-absent
**Path:** `supabase/functions/mark-absent/index.ts`
**Trigger:** POST — called by Supabase cron scheduler daily after `company_settings.attendance_cutoff_time`
**Auth:** service_role key (set as `SUPABASE_SERVICE_ROLE_KEY` Edge Function secret)
**Purpose:** Inserts absent rows for active employees with no clock-in and no approved leave for today (resolved in company timezone).
**Schedule setup:** In Supabase dashboard → Cron → New cron job → `POST https://<project>.supabase.co/functions/v1/mark-absent` with Authorization: `Bearer <service_role_key>`. Set cron to fire after cutoff (e.g. `0 2 * * *` = 10:00 AM Asia/Manila for UTC+8 with 09:00 cutoff).

## Company Settings (singleton)

Managed in Supabase dashboard or via super_admin UI (planned Phase 11).

| Setting | Default | Notes |
|---|---|---|
| `timezone` | `Asia/Manila` | IANA timezone. All "today" resolution and time display use this. |
| `attendance_cutoff_time` | `09:00:00` | Clock-ins after this are marked Late. Edge Function fires after this time. |
| `gps_required` | `false` | When true, browser requests geolocation on clock-in. Denial = null location, clock-in still succeeds. |
| `ai_rate_limit_per_user_per_day` | `50` | Max AI chat requests per user per day (Phase 9+). |

## Environments

Three Supabase projects: dev / staging / prod. Migrations applied via Supabase CLI (`supabase db push`) against each environment. Edge Function secrets set per-environment in Supabase dashboard.
