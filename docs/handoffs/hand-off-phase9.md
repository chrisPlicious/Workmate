# Handoff — Phase 9: AI Knowledge Assistant (Read-Only)
> Updated: Phase 9 — initial orchestrator + schema-guardian run

---

## Summary

Phase 9 ships the AI Knowledge Assistant: pgvector-backed RAG over uploaded HR documents, live user HR context injection, and a conversational chat UI. Read-only — no transactional actions (Phase 10).

---

## Orchestrator Routing

```
Category:        New Feature
Schema changes:  Yes — create knowledge_chunks (with vector column), ai_conversations tables; enable pgvector
Agents invoked:  schema-guardian → implementer → test-writer → test-runner → impact-analyzer → docs-sync → doc-writer → unlock-checker
Agents skipped:  None
Reason:          New Feature with schema changes → full chain
```

---

## Schema Changes

### Schema Guardian Report

```
Risk Level: 🟢 Low
Changes:
  - Enable pgvector extension (new extension, no existing data touched)
  - CREATE TABLE knowledge_chunks — id, document_id (→ knowledge_documents), content text, embedding vector(1536), chunk_index int
  - CREATE TABLE ai_conversations — id, user_id (→ users), messages jsonb, created_at, updated_at
  - Indexes: ivfflat or hnsw on knowledge_chunks.embedding for similarity search
  - RLS on both new tables

Destructive Operations: None
Reversible: Yes — DROP TABLE knowledge_chunks; DROP TABLE ai_conversations; DROP EXTENSION vector (if unused elsewhere)
Downstream Conflicts:
  - Phase 10 reuses ai_conversations (read/write) — no conflict, same schema
  - Phase 10 tool calls write leave_requests, attendance_logs — unaffected by Phase 9 additions
Stack-Specific Flags:
  - knowledge_documents already exists (Phase 7); knowledge_chunks FK references it — verified
  - Storage bucket 'knowledge-documents' already exists — embedding pipeline reads via signed URL
  - pgvector must be enabled before table creation in same migration
Human Acknowledgment Required: No
```

---

## Execution Timing

| Run | Started | Finished | Duration |
|---|---|---|---|
| /Phase9 orchestrator | 2026-06-08T00:13:48Z | 2026-06-08T00:14:28Z | ~40s |
| /Phase9 schema-guardian | 2026-06-08T00:14:28Z | 2026-06-08T00:15:09Z | ~41s |
| /Phase9 implementer | 2026-06-08T00:15:09Z | 2026-06-08T00:34:07Z | ~19m |
| /Phase9 test-writer | 2026-06-08T00:34:07Z | 2026-06-08T00:36:45Z | ~2m38s |
| /Phase9 test-runner | 2026-06-08T00:36:45Z | 2026-06-08T00:38:22Z | ~1m37s |
| /Phase9 impact-analyzer | 2026-06-08T00:38:22Z | 2026-06-08T00:40:05Z | ~1m43s |
| /Phase9 docs-sync | 2026-06-08T00:40:05Z | 2026-06-08T00:41:30Z | ~1m25s |
| /Phase9 doc-writer | 2026-06-08T00:41:30Z | 2026-06-08T00:43:10Z | ~1m40s |

---

## Implementation

```
Implementer Report
Files Created:
  - supabase/migrations/20260608000000_phase9_ai_knowledge.sql
  - supabase/functions/embed-document/index.ts
  - supabase/functions/ai-chat/index.ts
  - src/types/ai.ts
  - src/lib/ai.ts
  - src/pages/ai/AiChatPage.tsx

Files Modified:
  - src/types/index.ts — export ai types
  - src/router/index.tsx — add /ai/chat route (all authenticated)
  - src/components/layout/Sidebar.tsx — AI Assistant → /ai/chat
  - src/components/layout/BottomNav.tsx — replace 'Directory' with 'Ask HR' → /ai/chat
  - src/pages/employee/DashboardPage.tsx — Ask HR card → navigate /ai/chat
  - src/lib/knowledge.ts — add getDocumentChunkCount()
  - src/pages/hr-admin/KnowledgeBasePage.tsx — embed button + chunk count badge per doc

Tasks Completed:
  - pgvector migration with knowledge_chunks (HNSW index, vector(1536)) + ai_conversations
  - match_knowledge_chunks RPC (cosine similarity, active docs only)
  - embed-document Edge Function: text/PDF extraction, 1500-char chunking, OpenAI embeddings
  - ai-chat Edge Function: JWT auth, rate limiting, live HR context injection, RAG, Claude API
    (claude-haiku-4-5-20251001 with system prompt caching)
  - AiChatPage: desktop + mobile responsive, typing indicator, source chips, quick actions
  - Role-sensitive HR context: employee=own, manager=team pending leave, hr_admin=org
  - KnowledgeBasePage: embed trigger button, chunk count badge, embed error display

Tasks Blocked: None

Mockup Deviations:
  - BottomNav: replaced 'Directory' link with 'Ask HR' → /ai/chat to surface AI prominently on mobile

Notes for test-writer:
  - embed-document requires OPENAI_API_KEY Edge Function secret
  - ai-chat requires ANTHROPIC_API_KEY + OPENAI_API_KEY secrets
  - Migration must be applied before Edge Functions are deployed
  - Rate limit defaults to company_settings.ai_rate_limit_per_user_per_day (default 50)
  - ai-chat uses claude-haiku-4-5-20251001 with cache_control ephemeral on system prompt
```

---

## Build Tab

_(Issues logged here block the phase gate. Empty = no open issues.)_

---

## Manual Test Cases

| ID | Title | Role | Steps | Expected |
|---|---|---|---|---|
| M9-1 | Navigate to AI chat | Employee | Log in as employee → click "AI Assistant" in sidebar or "Ask HR" in bottom nav | `/ai/chat` loads; empty state shows 4 quick-action chips |
| M9-2 | Send a message and receive reply | Employee | On `/ai/chat`, type "What is my leave balance?" → press Enter | Typing indicator appears; assistant reply arrives with leave balance data; no source chips (data from live context, not docs) |
| M9-3 | Source chips appear for doc-sourced answers | Employee | Ask "What is the company leave policy?" (requires embedded policy doc) | Reply shows source chip(s) below message listing matched document title and label |
| M9-4 | Conversation persists after refresh | Employee | Send 2+ messages → refresh page | Chat history loads; previous messages visible in correct order |
| M9-5 | New conversation button | Employee | After 1+ messages, click edit_square icon in header | Chat clears to empty state; new conversation_id used on next send |
| M9-6 | Manager sees team pending leave in context | Manager | Log in as manager → ask "Who on my team has pending leave?" | Reply lists direct reports with pending leave requests; no other team's data |
| M9-7 | HR Admin triggers document embedding | HR Admin | Log in as hr_admin → go to `/hr-admin/knowledge-base` → click embed button (brain icon) on an active document | Button shows spinner; on success, chunk count badge turns green with "X chunks"; no error shown |
| M9-8 | Chunk count badge reflects embed state | HR Admin | On `/hr-admin/knowledge-base`, view a document that has NOT been embedded vs one that has | Un-embedded = amber "Not embedded"; embedded = green "X chunks" |
| M9-9 | Re-embed replaces existing chunks | HR Admin | Embed same document twice | Second embed succeeds; chunk count may differ if doc unchanged; no duplicate chunks (old chunks deleted atomically) |
| M9-10 | Rate limit enforcement | Employee | (Requires modifying `ai_rate_limit_per_user_per_day` to a low value OR sending 50 messages) After hitting daily limit, send one more message | Request rejected with rate limit message; `rate_limit_remaining` shown as 0 in header |

---

## Mockup Deviations

| ID | Screen | Deviation | Reason |
|---|---|---|---|
| D9-1 | Bottom Nav | Replaced "Directory" tab with "Ask HR" (→ `/ai/chat`) | Surfaces AI assistant prominently on mobile; Directory accessible via sidebar on desktop |
