# Phase 4 — Attendance & Time Tracking
> Location: .claude/commands/Phase4.md
> Invoke by typing: /Phase4

---

## Pre-flight Checks

1. Read `CLAUDE.md`
2. Read `docs/state/project-state.md`
3. Verify Phase 3 is marked Pass before proceeding
4. Read `docs/planning/plan.md` — Phase 4 definition
5. Read `docs/planning/mockup.html` — visual reference for any UI work
6. Confirm with human: "Ready to begin Phase 4 — Attendance & Time Tracking. Shall I proceed?"

---

## Scope

- Employee: clock in / clock out (server timestamp is authoritative)
- Optional location capture on clock-in via `navigator.geolocation` when `company_settings.gps_required` — in-context permission prompt; on denial the clock-in still succeeds with null location (deterrent, not enforcement; spoofable)
- Auto-mark absent if no clock-in by configurable cutoff time — cutoff and "today" resolved against company_settings.timezone, not device locale; timestamps stored UTC
- Manager: today's attendance board (present / absent / late / on leave)
- HR Admin: full attendance report by employee or date range
- Integration with leave data — mark "on leave" status automatically on approved leave days

---

## Execution

Invoke the **orchestrator** agent. It will read Phase 4's metadata from `docs/planning/plan.md` (`Category:` + `Schema changes:`), apply the routing rules, and delegate to the appropriate downstream agents in order.

`.claude/agents/orchestrator.md`

The orchestrator records its routing decision (which agents ran, which were skipped, and why) at the top of `docs/handoffs/hand-off-phase4.md` so the audit trail is preserved.

To customise routing for this project, edit `.claude/agents/orchestrator.md` directly — no rebuild needed.
