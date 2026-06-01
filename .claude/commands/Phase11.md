# Phase 11 — Polish, Testing & Launch
> Location: .claude/commands/Phase11.md
> Invoke by typing: /Phase11

---

## Pre-flight Checks

1. Read `CLAUDE.md`
2. Read `docs/state/project-state.md`
3. Verify Phase 10 is marked Pass before proceeding
4. Read `docs/planning/plan.md` — Phase 11 definition
5. Read `docs/planning/mockup.html` — visual reference for any UI work
6. Confirm with human: "Ready to begin Phase 11 — Polish, Testing & Launch. Shall I proceed?"

---

## Scope

- End-to-end testing of all flows (leave, attendance, payslips, notifications, AI assistant) with Playwright across multiple browsers
- AI assistant evaluation — test query coverage, edge cases, hallucination checks on policy RAG
- Accessibility review — WCAG: contrast, browser zoom / font scaling, keyboard navigation, ARIA labels, screen reader
- Performance audit (query optimisation, pagination on lists, embedding search latency, bundle size / code-splitting, Lighthouse)
- HR Admin bulk employee import (CSV upload)
- PWA production hardening — service-worker caching strategy verified, install tested on Android + iOS Safari + desktop, CSP response headers, cache-busting / deploy invalidation
- Production Supabase environment setup (backups, connection pooling, pgvector index tuning)
- Internal documentation and HR admin training guide (including knowledge base management)

---

## Execution

Invoke the **orchestrator** agent. It will read Phase 11's metadata from `docs/planning/plan.md` (`Category:` + `Schema changes:`), apply the routing rules, and delegate to the appropriate downstream agents in order.

`.claude/agents/orchestrator.md`

The orchestrator records its routing decision (which agents ran, which were skipped, and why) at the top of `docs/handoffs/hand-off-phase11.md` so the audit trail is preserved.

To customise routing for this project, edit `.claude/agents/orchestrator.md` directly — no rebuild needed.
