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

Managed in Supabase dashboard → Table Editor → `company_settings`.

| Setting | Default | Notes |
|---|---|---|
| `timezone` | `Asia/Manila` | IANA timezone. All "today" resolution and time display use this. |
| `attendance_cutoff_time` | `09:00:00` | Clock-ins after this are marked Late. Edge Function fires after this time. |
| `gps_required` | `false` | When true, browser requests geolocation on clock-in. Denial = null location, clock-in still succeeds. |
| `ai_rate_limit_per_user_per_day` | `50` | Max AI chat requests per user per day (Phase 9+). |

## Environments

Three Supabase projects: dev / staging / prod. Migrations applied via Supabase CLI (`supabase db push`) against each environment. Edge Function secrets set per-environment in Supabase dashboard.

## Production Hardening

### Security Headers
CSP and security headers are configured in two places (use whichever matches your host):
- **Netlify:** `public/_headers` — `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`
- **Vercel:** `vercel.json` headers block — same header set; asset routes get `Cache-Control: public, max-age=31536000, immutable`

### PWA Update Flow
`vite-plugin-pwa` with `registerType: 'prompt'`. When a new build is deployed, users see the "New version available" banner (bottom of screen). Clicking **Update** calls `updateServiceWorker(true)` (skip-waiting) and reloads. The service worker polls for updates every 60 minutes.

### pgvector Index (production)
After initial data load, tune the IVFFlat index for production scale:
```sql
CREATE INDEX CONCURRENTLY ON knowledge_chunks
  USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);
```
Adjust `lists` proportional to row count (rule of thumb: `sqrt(rows)`).

### Production Launch Checklist

| # | Task | Where |
|---|---|---|
| 1 | Set `PAYSLIP_WEBHOOK_SECRET` | Supabase → Edge Functions → receive-payslip-email → Secrets |
| 2 | Set `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | Supabase → Edge Functions → Secrets |
| 3 | Set `ANTHROPIC_API_KEY` | Supabase → Edge Functions → Secrets |
| 4 | Populate `payslip_sender_allowlist` | Supabase → Table Editor → `company_settings` |
| 5 | Configure SendGrid Inbound Parse | SendGrid → Inbound Parse → webhook URL (see receive-payslip-email setup) |
| 6 | Enable daily database backups | Supabase → Project Settings → Database → Backups |
| 7 | Enable connection pooling (Supavisor) | Supabase → Project Settings → Database → Connection pooling |
| 8 | Tune pgvector IVFFlat index | Run SQL above after data load |
| 9 | Verify PWA install on Android / iOS / desktop | Open site URL → browser install prompt |
| 10 | Confirm CSP headers live | `curl -I https://<your-domain>/myhr/` → check `content-security-policy` header |

## E2E Testing

Playwright test suite in `e2e/` directory. Requires a running dev or staging server. Environment variables for test credentials:

```
E2E_BASE_URL=https://your-staging-url/myhr/
E2E_EMPLOYEE_EMAIL=employee@myhr.test
E2E_EMPLOYEE_PASSWORD=...
E2E_MANAGER_EMAIL=manager@myhr.test
E2E_MANAGER_PASSWORD=...
E2E_ADMIN_EMAIL=admin@myhr.test
E2E_ADMIN_PASSWORD=...
```

Run: `npm run test:e2e` (all browsers) or `npm run test:e2e:ui` (interactive mode).
