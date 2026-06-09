# Phase 8 — Dashboards & Reports
> Location: .claude/commands/Phase8.md
> Invoke by typing: /Phase8

---

## Pre-flight Checks

1. Read `CLAUDE.md`
2. Read `docs/state/project-state.md`
3. Verify Phase 7 is marked Pass before proceeding
4. Read `docs/planning/plan.md` — Phase 8 definition
5. Read `docs/planning/mockup.html` — visual reference for any UI work
6. Confirm with human: "Ready to begin Phase 8 — Dashboards & Reports. Shall I proceed?"

---

## Scope

- HR Admin dashboard: headcount, on-leave today, pending approvals, attendance rate, onboarding completion rate
- Manager dashboard: team availability calendar, pending leave queue, team attendance today
- Leave report: export CSV by department/date range
- Attendance report: export CSV by employee/date range
- Supabase Edge Function for aggregated metrics
- Responsive: dashboards desktop-optimized; cards stack and tables scroll/collapse on mobile

---

## Execution

Invoke the **orchestrator** agent. It will read Phase 8's metadata from `docs/planning/plan.md` (`Category:` + `Schema changes:`), apply the routing rules, and delegate to the appropriate downstream agents in order.

`.claude/agents/orchestrator.md`

The orchestrator records its routing decision (which agents ran, which were skipped, and why) at the top of `docs/handoffs/hand-off-phase8.md` so the audit trail is preserved.

To customise routing for this project, edit `.claude/agents/orchestrator.md` directly — no rebuild needed.
