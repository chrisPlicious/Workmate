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

### receive-payslip-email
> Updated: Phase 6 — Payslip Email Notification Bridge
**Path:** `supabase/functions/receive-payslip-email/index.ts`
**Trigger:** POST — called by SendGrid Inbound Parse on inbound email receipt
**Auth:** query-param `?secret=<PAYSLIP_WEBHOOK_SECRET>` matched against Edge Function secret
**Purpose:** Parses inbound payslip emails, sanitizes HTML, matches employee by `to` address, writes payslip notification, sends Resend arrival email. Unknown recipients notify all hr_admin users.
**Setup:**
1. Set `PAYSLIP_WEBHOOK_SECRET` in Supabase dashboard → Edge Functions → receive-payslip-email → Secrets
2. Set `RESEND_API_KEY` and `RESEND_FROM_EMAIL` secrets (shared with send-notification-email)
3. In SendGrid: Settings → Inbound Parse → add MX record for your domain → set webhook URL: `https://<project-ref>.supabase.co/functions/v1/receive-payslip-email?secret=<PAYSLIP_WEBHOOK_SECRET>`
4. In Supabase: update `company_settings.payslip_sender_allowlist` with actual payroll sender email(s)
5. Optionally set `company_settings.email_provider_config = '{"strict_auth": true}'` to reject emails failing both SPF and DKIM

### send-notification-email
**Path:** `supabase/functions/send-notification-email/index.ts`
**Note:** Skips `type='payslip'` notifications — payslip Resend email is sent directly by `receive-payslip-email` instead.

## Storage Buckets

> Updated: Phase 7 — Onboarding Tracking

### knowledge-documents
**Bucket ID:** `knowledge-documents`
**Visibility:** Private (no public access)
**File size limit:** 50 MB
**Accepted types:** PDF, Word (.doc/.docx), plain text
**Access:** Authenticated read via signed URLs (1h expiry). HR Admin / Super Admin write.
**Note:** Bucket created via migration `20260603000000_phase7_onboarding.sql`. Storage RLS policies applied in same migration.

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
