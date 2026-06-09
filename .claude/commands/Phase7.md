# Phase 7 — Onboarding Tracking
> Location: .claude/commands/Phase7.md
> Invoke by typing: /Phase7

---

## Pre-flight Checks

1. Read `CLAUDE.md`
2. Read `docs/state/project-state.md`
3. Verify Phase 6 is marked Pass before proceeding
4. Read `docs/planning/plan.md` — Phase 7 definition
5. Read `docs/planning/mockup.html` — visual reference for any UI work
6. Confirm with human: "Ready to begin Phase 7 — Onboarding Tracking. Shall I proceed?"

---

## Scope

- HR Admin: create and manage onboarding task templates (title, description, order, required flag)
- HR Admin: assign onboarding task set to a new employee on account creation
- Employee: view onboarding checklist, mark tasks as complete (responsive progress bar)
- HR Admin: view onboarding completion status per employee
- HR Admin: upload onboarding documents (handbook, IT setup guides, benefits explainer) to knowledge base storage — ready for RAG in Phase 9

---

## Execution

Invoke the **orchestrator** agent. It will read Phase 7's metadata from `docs/planning/plan.md` (`Category:` + `Schema changes:`), apply the routing rules, and delegate to the appropriate downstream agents in order.

`.claude/agents/orchestrator.md`

The orchestrator records its routing decision (which agents ran, which were skipped, and why) at the top of `docs/handoffs/hand-off-phase7.md` so the audit trail is preserved.

To customise routing for this project, edit `.claude/agents/orchestrator.md` directly — no rebuild needed.
