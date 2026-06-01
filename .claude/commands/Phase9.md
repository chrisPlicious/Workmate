# Phase 9 — AI Knowledge Assistant (Read-Only)
> Location: .claude/commands/Phase9.md
> Invoke by typing: /Phase9

---

## Pre-flight Checks

1. Read `CLAUDE.md`
2. Read `docs/state/project-state.md`
3. Verify Phase 8 is marked Pass before proceeding
4. Read `docs/planning/plan.md` — Phase 9 definition
5. Read `docs/planning/mockup.html` — visual reference for any UI work
6. Confirm with human: "Ready to begin Phase 9 — AI Knowledge Assistant (Read-Only). Shall I proceed?"

---

## Scope

- Enable pgvector extension in Supabase
- Build document chunking and embedding pipeline (Edge Function) — processes uploads from Phase 7 knowledge_documents into knowledge_chunks with vector embeddings
- HR Admin: knowledge base manager screen — upload, label (policy | onboarding | handbook | benefits), activate/deactivate documents; trigger re-embedding on update
- Build /ai/chat Edge Function — injects requesting user's live HR context (leave balances, recent attendance, payslip summary) + retrieves relevant knowledge_chunks via vector similarity search + calls Claude API
- AI assistant chat screen (responsive — full panel on desktop, messaging-app style on mobile web with bottom input bar) — conversational UI, message history, typing indicator
- Role-sensitive responses — employee sees own data only; manager sees team data; HR admin gets aggregated insights
- Example queries handled: leave balance, payslip history, policy questions, onboarding steps, team availability (manager)

---

## Execution

Invoke the **orchestrator** agent. It will read Phase 9's metadata from `docs/planning/plan.md` (`Category:` + `Schema changes:`), apply the routing rules, and delegate to the appropriate downstream agents in order.

`.claude/agents/orchestrator.md`

The orchestrator records its routing decision (which agents ran, which were skipped, and why) at the top of `docs/handoffs/hand-off-phase9.md` so the audit trail is preserved.

To customise routing for this project, edit `.claude/agents/orchestrator.md` directly — no rebuild needed.
