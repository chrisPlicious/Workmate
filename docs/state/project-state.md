# Project State — Workmate
> Live heartbeat. Owned by doc-writer and unlock-checker agents. Do not edit manually during active phases.
> Last updated: 2026-06-02 (initialized)

---

## Current Status

```
Project:        Workmate
Current Phase:  11 (Final)
Phase Status:   ✅ Pass — Project Complete 🎉
Next Phase:     — (None — all 11 phases complete)
Last Updated:   2026-06-09
```

---

## Phase Log

| Phase | Status | Completed | Notes |
|---|---|---|---|
| Phase 1 | ✅ Pass | 2026-06-01 | Foundation, Auth, Audit & App Shell |
| Phase 2 | ✅ Pass | 2026-06-02 | Employee Directory |
| Phase 3 | ✅ Pass | 2026-06-02 | Leave Management |
| Phase 4 | ✅ Pass | 2026-06-02 | Attendance & Time Tracking |
| Phase 5 | ✅ Pass | 2026-06-03 | Approvals & Notifications — M5-10 deferred (cron not yet scheduled) |
| Phase 6 | ✅ Pass | 2026-06-03 | Payslip Email Notification Bridge — SendGrid config + allowlist deferred to ops |
| Phase 7 | ✅ Pass | 2026-06-03 | Onboarding Tracking |
| Phase 8 | ✅ Pass | 2026-06-05 | Dashboards & Reports |
| Phase 9 | ✅ Pass | 2026-06-08 | AI Knowledge Assistant (Read-Only) |
| Phase 10 | ✅ Pass | 2026-06-09 | AI Transactional Assistant — all 13 manual tests verified |
| Phase 11 | ✅ Pass | 2026-06-09 | Polish, Testing & Launch — bulk import, Playwright E2E, CSP headers, accessibility, training guide — all 13 manual tests verified |

> Statuses: ⏳ Locked · 🔄 In Progress · ✅ Pass · ❌ Failed · 🔁 Revised

---

## Key Decisions Log

| Phase | Decision | Why | Affects |
|---|---|---|---|
| Phase 8 | Edge Function auth pattern: verify JWT via admin.auth.getUser() + users.role check | Secure aggregation without exposing service key to client; same pattern required for Phase 9 AI functions | /ai/chat, /ai/confirm-action Edge Functions |
| Phase 10 | claude-haiku-4-5-20251001 retained for ai-chat tool-calling | Free-tier $5 credit budget — sonnet cost too high for sustained use; haiku handles tool-calling adequately for this scale | Phase 11 cost monitoring; upgrade to sonnet only if tool accuracy issues surface in manual testing |
| Phase 10 | Idempotency via audit_logs.before JSONB containing idempotency_key | No separate idempotency table needed; dedup query uses .contains('before', {idempotency_key}) on audit_logs | Phase 11 regression test must verify single audit_log row on double-confirm |
| Phase 10 | ai-confirm-action uses dual clients: supabaseAdmin for auth+dedup+audit, supabaseUser for RPC execution | RPC functions (submit_leave_request, clock_in, etc.) depend on auth.uid() context; user-scoped client preserves this while admin client handles cross-cutting concerns | Any future Edge Functions that call user-scoped RPCs must follow same pattern |
| Phase 9 | claude-haiku-4-5-20251001 selected for ai-chat (with system prompt caching) | Cost-efficient for read-only Q&A at scale; re-evaluate for Phase 10 tool-calling complexity | Phase 10 ai-chat extension |
| Phase 9 | OpenAI text-embedding-3-small (1536 dims) for knowledge_chunks embeddings | Claude API has no embeddings endpoint; text-embedding-3-small is standard for Supabase pgvector RAG | embed-document Edge Function; OPENAI_API_KEY secret required |
| Phase 9 | ai_conversations.messages: {role, content, created_at}[] JSONB; rolling compaction at 20 | Bounds token cost for long threads; compaction in Edge Function before Claude call | Phase 10 tool-calling must preserve this format |
| Phase 8 | Dashboard metrics served via Edge Function, not direct PostgREST | Aggregates need service-role to bypass RLS for org-wide counts; client key can't see all rows | get-dashboard-metrics, future analytics functions |
| Phase 7 | DB trigger auto-assigns all tasks to new users on INSERT + new task to all existing users | Removes manual assign step; ensures no employee misses a task | onboarding_progress, EmployeeFormPage |
| Phase 7 | onboarding_tasks are global templates (not per-department) | Simplest model matching scope; no department filter in acceptance criteria | onboarding lib, Phase 8 completion rate |
| Phase 7 | knowledge-documents storage bucket private (signed URLs for access) | Documents contain sensitive HR content; public bucket inappropriate | Phase 9 embedding pipeline |
| Phase 6 | SendGrid Inbound Parse format used for webhook | Plan's dummy-data strategy; isolate provider parsing layer for easy swap | receive-payslip-email edge function |
| Phase 6 | Webhook auth via query-param `?secret=` | Simplest auth for inbound webhook URL config; secret set as Supabase Edge Function secret | All payslip webhook calls |
| Phase 6 | `sandbox=""` (no permissions) on payslip iframe | Strictest possible CSP; prevents all scripts, forms, network from payslip HTML | PayslipViewerPage |
| Phase 6 | html_body NOT exposed to AI context in Phase 9 | Privacy boundary + token budget; subject+received_at sufficient for payslip queries | Phase 9 AI context injection |
| Phase 6 | Sidebar "Payslips" nav wires to /notifications | Payslip list IS the notifications list (type=payslip); no separate list page in scope | Sidebar, routing |

---

## Schema Migration History

| # | Phase | Migration | Risk | Applied | Notes |
|---|---|---|---|---|---|

---

## Mockup Deviations Log

_(populated by doc-writer when deviations are recorded in handoffs)_

---

## Pending Agent Proposals

_(populated when meta-agent runs)_
