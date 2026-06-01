# Phase 3 — Leave Management
> Location: .claude/commands/Phase3.md
> Invoke by typing: /Phase3

---

## Pre-flight Checks

1. Read `CLAUDE.md`
2. Read `docs/state/project-state.md`
3. Verify Phase 2 is marked Pass before proceeding
4. Read `docs/planning/plan.md` — Phase 3 definition
5. Read `docs/planning/mockup.html` — visual reference for any UI work
6. Confirm with human: "Ready to begin Phase 3 — Leave Management. Shall I proceed?"

---

## Scope

- HR Admin: configure leave types (name, max days, paid/unpaid)
- Employee: apply for leave (type, date range, reason)
- System: calculate days, check balance, prevent conflicts — balance decrement runs in the same transaction as approval with a row lock to prevent concurrent over-draw
- Handle half-day leave and public-holiday exclusion (scope rules with HR before coding — see Risks)
- Manager / HR Admin: approve or reject with comment
- Employee: view leave history, remaining balances, cancel pending requests
- Leave calendar — team view for managers (responsive: full calendar desktop, agenda/list on mobile)

---

## Execution

Invoke the **orchestrator** agent. It will read Phase 3's metadata from `docs/planning/plan.md` (`Category:` + `Schema changes:`), apply the routing rules, and delegate to the appropriate downstream agents in order.

`.claude/agents/orchestrator.md`

The orchestrator records its routing decision (which agents ran, which were skipped, and why) at the top of `docs/handoffs/hand-off-phase3.md` so the audit trail is preserved.

To customise routing for this project, edit `.claude/agents/orchestrator.md` directly — no rebuild needed.
