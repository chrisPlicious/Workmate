# Phase 1 — Phase 1
> Location: .claude/commands/Phase1.md
> Invoke by typing: /Phase1

---

## Pre-flight Checks

1. Read `CLAUDE.md`
2. Read `docs/state/project-state.md`
3. Phase 1 is the first phase — no previous phase required
4. Read `docs/planning/plan.md` — Phase 1 definition
5. Read `docs/planning/mockup.html` — visual reference for any UI work
6. Confirm with human: "Ready to begin Phase 1 — Phase 1. Shall I proceed?"

---

## Scope

_Scope to be defined — copy from `docs/planning/plan.md` Phase 1._

---

## Execution

Invoke the **orchestrator** agent. It will read Phase 1's metadata from `docs/planning/plan.md` (`Category:` + `Schema changes:`), apply the routing rules, and delegate to the appropriate downstream agents in order.

`.claude/agents/orchestrator.md`

The orchestrator records its routing decision (which agents ran, which were skipped, and why) at the top of `docs/handoffs/hand-off-phase1.md` so the audit trail is preserved.

To customise routing for this project, edit `.claude/agents/orchestrator.md` directly — no rebuild needed.
