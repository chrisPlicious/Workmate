# Workmate

A full-featured HR management web application built for small-to-mid-size companies. Covers the complete employee lifecycle — from onboarding through daily attendance, leave management, payslip delivery, and AI-assisted HR workflows.

## Stack

| Layer | Technology |
|---|---|
| Frontend | Vite + React 18 + TypeScript, React Router v6, Tailwind CSS |
| Backend | Supabase (PostgreSQL, PostgREST, Auth, Storage, Edge Functions) |
| AI | Anthropic Claude (claude-haiku-4-5) for chat and tool-calling, Voyage AI (voyage-large-2) for RAG embeddings |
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
HR Admins upload company documents (PDF, DOCX). Documents are chunked and embedded into `knowledge_chunks` via pgvector (Voyage AI `voyage-large-2`, 1024 dims) for semantic search and RAG retrieval.

---

## AI Assistant — Agentic RAG

MyHR ships a full **agentic RAG assistant** at `/ai/chat`. It combines live HR data retrieval, semantic knowledge base search, and tool-calling execution — all in a single conversational interface scoped to the authenticated user's role.

### Architecture

```
User message
     │
     ├─► Live HR context injection (parallel Supabase queries)
     │     leave balances · attendance · payslips · leave types
     │     active requests · today's clock status · calendar events
     │     team pending leave (managers) · employee list (HR admins)
     │
     ├─► Multi-turn RAG retrieval (Voyage AI voyage-large-2 → pgvector)
     │     Embeds: previous user message + current message (better follow-up recall)
     │     cosine similarity threshold: 0.72 · top-5 chunks returned
     │     source document chips surfaced in the UI per reply
     │
     └─► Claude haiku-4-5 with tool-calling
           system prompt cached (ephemeral) · 0.3 temperature
           read-only tools execute immediately
           transactional tools → confirmation card → ai-confirm-action Edge Function
```

### Tool Catalog

**Read-only tools** (execute immediately, no confirmation step):

| Tool | Who can use |
|---|---|
| `get_my_onboarding_progress` | All roles |
| `get_employee_onboarding_progress` | Managers, HR Admins |
| `get_all_onboarding_progress` | HR Admins only |
| `get_attendance_report` | Scoped by role (self / team / all) |
| `get_employees_without_leave_credits` | HR Admins only |

**Transactional tools** (require explicit user confirmation before execution):

| Tool | Who can use |
|---|---|
| `submit_leave_request` | All roles |
| `endorse_leave_request` | All roles |
| `cancel_leave_request` | All roles |
| `clock_in` / `clock_out` | All roles |
| `approve_leave` / `reject_leave` | Managers, HR Admins |
| `submit_leave_request_for_employee` | HR Admins only |
| `allocate_leave_credits` | HR Admins only |

### Two-Step Confirmation Flow

Transactional actions are never executed speculatively. The flow is:

1. Claude proposes an action with a human-readable summary card
2. User reviews and taps **Confirm**
3. `ai-confirm-action` Edge Function re-validates auth, role, and idempotency before executing the underlying RPC
4. Audit log row written with `source = ai_assistant`

Idempotency is enforced via JSONB lookup on `audit_logs.before` — double-confirm is a no-op.

### Leave Workflow via Chat

Employees follow a two-step leave workflow through conversation:

1. **Draft** — `submit_leave_request` saves a draft (not yet in the approval queue)
2. **Endorse** — `endorse_leave_request` sends the draft to HR Checker 1 for approval

The assistant enforces date-direction rules per leave type (`past` / `future` / `any`), advance-notice windows, and balance checks. When balance is insufficient, No Pay Leave is proactively suggested.

### Security Guardrails

- **Prompt injection protection** — policy document content is injected as data only and cannot instruct the assistant to execute actions
- **Role-scoped context** — employees only see their own data; managers see their team; HR Admins see org-wide aggregates
- **Server-side re-validation** — every confirmed action re-checks JWT, role, and permissions at execution time; client context is untrusted
- **Audit trail** — every AI-executed action writes an immutable `audit_logs` row
- **Rate limiting** — per-user daily message limit configurable in `company_settings`
- **Conversation compaction** — rolling window of 35 messages bounds token cost for long threads

---

## Role Matrix

| Capability | Employee | Manager | HR Admin | Super Admin |
|---|:---:|:---:|:---:|:---:|
| View own profile / directory | ✅ | ✅ | ✅ | ✅ |
| Clock in / out | ✅ | ✅ | ✅ | ✅ |
| Apply for leave | ✅ | ✅ | ✅ | ✅ |
| AI assistant (read + transact own data) | ✅ | ✅ | ✅ | ✅ |
| Approve / reject team leave | — | ✅ | ✅ | ✅ |
| View team attendance board | — | ✅ | ✅ | ✅ |
| AI attendance reports (team scope) | — | ✅ | ✅ | ✅ |
| HR Admin dashboard & reports | — | — | ✅ | ✅ |
| Add / edit / deactivate employees | — | — | ✅ | ✅ |
| Configure leave types, holidays | — | — | ✅ | ✅ |
| Manage knowledge base | — | — | ✅ | ✅ |
| AI: file leave for employee, allocate credits | — | — | ✅ | ✅ |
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
    ai-chat/          # Agentic RAG + tool-calling assistant
    ai-confirm-action/# Transactional action executor with idempotency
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
- Voyage AI API key (embeddings)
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
ANTHROPIC_API_KEY
VOYAGE_API_KEY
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
- AI-executed actions are re-validated server-side at execution time; proposed action context from the client is untrusted.
