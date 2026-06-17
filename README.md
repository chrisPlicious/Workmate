# Workmate

A full-featured HR management web application built for small-to-mid-size companies. Covers the complete employee lifecycle — from onboarding through daily attendance, leave management, payslip delivery, and AI-assisted HR workflows.

## Stack

| Layer | Technology |
|---|---|
| Frontend | Vite + React 18 + TypeScript, React Router v6, Tailwind CSS |
| Backend | Supabase (PostgreSQL, PostgREST, Auth, Storage, Edge Functions) |
| AI | Anthropic Claude (claude-haiku-4-5) for chat/tool-calling, OpenAI text-embedding-3-small for RAG |
| Email | SendGrid Inbound Parse (payslip webhook), Resend (transactional) |
| PWA | vite-plugin-pwa (Workbox) |
| Hosting | Vercel / Netlify (SPA) + Supabase (backend) |
| Testing | Vitest (unit), Playwright (E2E) |

## Features

### Authentication & Roles
Email/password login via Supabase Auth. Four-tier role hierarchy: `employee → manager → hr_admin → super_admin`. Guards re-validate live session on every protected route.

### Employee Directory
Searchable, filterable employee card grid. Profile pages with avatar upload. HR Admins can add, edit, and deactivate employees. Bulk CSV import available.

### Leave Management
Employees apply for leave by type, date range, and optional half-day. Business hours calculated excluding weekends and public holidays. Managers and HR Admins approve or reject with a comment. Balances tracked in **hours** (1 day = 8h, half day = 4h). Concurrency-safe approval via `SELECT … FOR UPDATE` prevents balance overdraw.

### Attendance & Time Tracking
Employees clock in/out from the browser — server timestamp is authoritative (clients cannot forge times). Status auto-resolved on clock-in: **Present**, **Late** (after configurable cutoff), or **On Leave**. Optional GPS capture. A daily Edge Function cron auto-marks employees absent after cutoff. Managers see a real-time team board; HR Admins export full reports to CSV.

### Approvals & Notifications
Real-time bell badge for pending actions. Web Push notifications for leave decisions and payslip arrivals.

### Payslip Email Bridge
Payslips emailed by the payroll system are intercepted via SendGrid Inbound Parse webhook and delivered as in-app notifications. Employees view payslips in a sandboxed iframe with `sandbox=""` (no scripts, no network, strict CSP). A Resend transactional email alerts the employee. Unknown senders route to HR Admin. Sender allowlist and SPF/DKIM strictness are configurable.

### Onboarding Tracking
New employees receive an auto-assigned checklist via DB trigger. Task cards with checkbox completion, progress bar, and Required badges. HR Admins manage global task templates; new tasks are auto-assigned to all existing active users.

### Dashboards & Reports
- **HR Admin Dashboard** — Headcount, On Leave Today, Pending Approvals, Attendance Rate, Onboarding Completion Rate
- **Manager Dashboard** — team attendance board, pending leave queue, upcoming team leave calendar
- **Leave Report** — filter by department / date range / status, export CSV
- **Attendance Report** — filter by employee and date range, export CSV

### Knowledge Base
HR Admins upload company documents (PDF, DOCX). Documents are chunked and embedded into `knowledge_chunks` via pgvector (OpenAI `text-embedding-3-small`, 1536 dims) for RAG retrieval.

### AI Assistant
All authenticated users interact with an HR assistant at `/ai/chat`. Answers use live HR data (leave balances, attendance, payslip history) injected per request, plus RAG retrieval from the knowledge base via pgvector cosine similarity. Responses are role-sensitive. Source document chips appear below replies. Conversation history persists across sessions with rolling compaction at 20 messages. Per-user daily message limit enforced server-side.

**Transactional actions** — submit/cancel leave, clock in/out, approve/reject team leave — require an explicit confirmation step. The assistant presents a summary card; the user taps Confirm. Server re-validates every action at execution time. Idempotency prevents double-submission. Every AI-executed action writes an `audit_logs` row (`source = ai_assistant`). Policy documents cannot instruct the assistant to take actions (prompt-injection guard).

## Role Matrix

| Capability | Employee | Manager | HR Admin | Super Admin |
|---|:---:|:---:|:---:|:---:|
| View own profile / directory | ✅ | ✅ | ✅ | ✅ |
| Clock in / out | ✅ | ✅ | ✅ | ✅ |
| Apply for leave | ✅ | ✅ | ✅ | ✅ |
| Approve / reject team leave | — | ✅ | ✅ | ✅ |
| View team attendance board | — | ✅ | ✅ | ✅ |
| HR Admin dashboard & reports | — | — | ✅ | ✅ |
| Add / edit / deactivate employees | — | — | ✅ | ✅ |
| Configure leave types, holidays | — | — | ✅ | ✅ |
| Manage knowledge base | — | — | ✅ | ✅ |
| Company settings | — | — | — | ✅ |

## Project Structure

```
app/                  # React pages and layouts (React Router)
src/
  components/         # Shared UI components
  lib/                # Supabase client, helpers, types
  hooks/              # Custom React hooks
supabase/
  functions/          # Edge Functions (Deno)
  migrations/         # SQL migrations (11 phases)
public/               # Static assets, PWA manifest
docs/
  living/             # PRD, Architecture, Features, Business Rules, API, Operations
  planning/           # Original plan and mockups
  state/              # project-state.md (phase tracker)
  handoffs/           # Phase handoff documents
```

## Getting Started

### Prerequisites
- Node.js 18+
- A Supabase project (free tier works)
- OpenAI API key (embeddings)
- Anthropic API key (AI assistant)
- SendGrid account with Inbound Parse configured (payslip feature)
- Resend account (transactional email)

### Local Setup

```bash
# 1. Install dependencies
npm install

# 2. Copy env template and fill in values
cp .env.example .env.local
```

**.env.local** required variables:

```env
VITE_SUPABASE_URL=https://<project>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon-key>
```

Supabase Edge Function secrets (set via `supabase secrets set`):

```
OPENAI_API_KEY
ANTHROPIC_API_KEY
RESEND_API_KEY
PAYSLIP_WEBHOOK_SECRET
SENDGRID_API_KEY        # optional — for SPF/DKIM validation
```

```bash
# 3. Apply database migrations
supabase db push

# 4. Deploy Edge Functions
supabase functions deploy

# 5. Start dev server
npm run dev
```

### Commands

```bash
npm run dev          # Start Vite dev server
npm run build        # TypeScript check + production build
npm run lint         # ESLint
npm run test         # Vitest unit tests
npm run test:e2e     # Playwright E2E tests
```

## Security Notes

- All database access uses Row-Level Security (RLS). Employees can only read their own records.
- Privileged operations (leave submit/approve, clock in/out) run as `SECURITY DEFINER` RPCs — clients never hold write grants on sensitive tables.
- Audit log is append-only; no client `INSERT`/`UPDATE`/`DELETE` permission granted.
- Payslip HTML is rendered in a maximally restricted `sandbox=""` iframe with a `default-src 'none'` CSP meta tag.
- The AI assistant cannot be prompted by document content to execute actions (retrieved text is data-only).
- Service role key is never exposed to the browser — only used inside Edge Functions after JWT + role verification.
