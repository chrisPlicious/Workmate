# Operations

## Edge Functions

### mark-absent
**Path:** `supabase/functions/mark-absent/index.ts`
**Trigger:** POST — called by Supabase cron scheduler daily after `company_settings.attendance_cutoff_time`
**Auth:** service_role key (set as `SUPABASE_SERVICE_ROLE_KEY` Edge Function secret)
**Purpose:** Inserts absent rows for active employees with no clock-in and no approved leave for today (resolved in company timezone).
**Schedule setup:** In Supabase dashboard → Cron → New cron job → `POST https://<project>.supabase.co/functions/v1/mark-absent` with Authorization: `Bearer <service_role_key>`. Set cron to fire after cutoff (e.g. `0 2 * * *` = 10:00 AM Asia/Manila for UTC+8 with 09:00 cutoff).

### send-notification-email
**Path:** `supabase/functions/send-notification-email/index.ts`
**Trigger:** Database Webhook on `notifications` table INSERT event (configure in Supabase dashboard → Database → Webhooks)
**Auth:** Webhook secret header (Supabase auto-signs Database Webhook requests)
**Purpose:** Sends a transactional email via Resend API for every new non-payslip notification. Skips `type = 'payslip'` — Phase 6 owns payslip email delivery.
**Required secrets (Supabase dashboard → Edge Functions → Secrets):**
- `RESEND_API_KEY` — API key from resend.com
- `RESEND_FROM_EMAIL` — verified sender address, e.g. `MyHR <noreply@yourdomain.com>`
**Webhook setup:** Supabase dashboard → Database → Webhooks → Create new webhook → Table: `notifications` → Event: INSERT → HTTP endpoint: `https://<project>.supabase.co/functions/v1/send-notification-email`.

### birthday-reminders
**Path:** `supabase/functions/birthday-reminders/index.ts`
**Trigger:** POST — called by Supabase cron scheduler daily
**Auth:** service_role key
**Purpose:** Calls `create_birthday_reminders()` which inserts birthday and work-anniversary notifications for employees whose `birthday` or `hire_date` matches today (in company timezone). Idempotent — safe to re-run.
**Schedule setup:** Supabase dashboard → Cron → New cron job → `POST https://<project>.supabase.co/functions/v1/birthday-reminders` with service_role key. Suggested cron: `0 1 * * *` (01:00 UTC = 09:00 Asia/Manila).

## Company Settings (singleton)

Managed in Supabase dashboard or via super_admin UI (planned Phase 11).

| Setting | Default | Notes |
|---|---|---|
| `timezone` | `Asia/Manila` | IANA timezone. All "today" resolution and time display use this. |
| `attendance_cutoff_time` | `09:00:00` | Clock-ins after this are marked Late. Edge Function fires after this time. |
| `gps_required` | `false` | When true, browser requests geolocation on clock-in. Denial = null location, clock-in still succeeds. |
| `ai_rate_limit_per_user_per_day` | `50` | Max AI chat requests per user per day (Phase 9+). |
| `email_provider_config` | `null` | JSON config for payslip email provider (Phase 6). |
| `payslip_sender_allowlist` | `[]` | Allowed payslip sender addresses (Phase 6). |

## Environments

Three Supabase projects: dev / staging / prod. Migrations applied via Supabase CLI (`supabase db push`) against each environment. Edge Function secrets set per-environment in Supabase dashboard.
