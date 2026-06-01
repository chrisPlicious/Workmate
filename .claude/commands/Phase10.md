# Phase 10 — AI Transactional Assistant
> Location: .claude/commands/Phase10.md
> Invoke by typing: /Phase10

---

## Pre-flight Checks

1. Read `CLAUDE.md`
2. Read `docs/state/project-state.md`
3. Verify Phase 9 is marked Pass before proceeding
4. Read `docs/planning/plan.md` — Phase 10 definition
5. Read `docs/planning/mockup.html` — visual reference for any UI work
6. Confirm with human: "Ready to begin Phase 10 — AI Transactional Assistant. Shall I proceed?"

---

## Scope

- Extend /ai/chat Edge Function with Claude tool-calling — define tools: submit_leave_request, cancel_leave_request, clock_in, clock_out, approve_leave (manager), reject_leave (manager)
- Implement confirmation step — assistant always presents a summary and asks for explicit user confirmation before executing any action
- Implement /ai/confirm-action endpoint — executes the confirmed action against the relevant Supabase table and returns result
- Conversational leave filing flow: detect intent → ask clarifying questions (dates, type, reason) → confirm → submit → notify manager
- Conversational clock in/out: detect intent → confirm time/location → execute → confirm success
- Manager approval via chat: list pending requests → manager selects → approve or reject with comment → notify employee
- Error handling: insufficient balance, conflicting leave dates, already clocked in, etc. — assistant explains in natural language
- Execution safety: server re-validates every action at confirm time (never trusts the chat-proposed state); idempotency key blocks double-submit; RAG/document text never treated as executable instruction (prompt-injection guard); every executed action writes an audit_logs row (source = ai_assistant)
- Persist conversation history in ai_conversations for context continuity across sessions; rolling-summary compaction to bound token cost

---

## Execution

Invoke the **orchestrator** agent. It will read Phase 10's metadata from `docs/planning/plan.md` (`Category:` + `Schema changes:`), apply the routing rules, and delegate to the appropriate downstream agents in order.

`.claude/agents/orchestrator.md`

The orchestrator records its routing decision (which agents ran, which were skipped, and why) at the top of `docs/handoffs/hand-off-phase10.md` so the audit trail is preserved.

To customise routing for this project, edit `.claude/agents/orchestrator.md` directly — no rebuild needed.
