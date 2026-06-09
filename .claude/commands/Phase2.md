# Phase 2 — Employee Directory
> Location: .claude/commands/Phase2.md
> Invoke by typing: /Phase2

---

## Pre-flight Checks

1. Read `CLAUDE.md`
2. Read `docs/state/project-state.md`
3. Verify Phase 1 is marked Pass before proceeding
4. Read `docs/planning/plan.md` — Phase 2 definition
5. Read `docs/planning/mockup.html` — visual reference for any UI work
6. Confirm with human: "Ready to begin Phase 2 — Employee Directory. Shall I proceed?"

---

## Scope

- Build employee list screen with search and department filter (responsive list)
- Build individual profile page (name, role, department, contact, hire date)
- HR Admin: add/edit/deactivate employee profiles
- Avatar upload via Supabase Storage
- Department management (create, assign manager)

---

## Execution

Invoke the **orchestrator** agent. It will read Phase 2's metadata from `docs/planning/plan.md` (`Category:` + `Schema changes:`), apply the routing rules, and delegate to the appropriate downstream agents in order.

`.claude/agents/orchestrator.md`

The orchestrator records its routing decision (which agents ran, which were skipped, and why) at the top of `docs/handoffs/hand-off-phase2.md` so the audit trail is preserved.

To customise routing for this project, edit `.claude/agents/orchestrator.md` directly — no rebuild needed.
