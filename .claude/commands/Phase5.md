# Phase 5 — Approvals & Notifications
> Location: .claude/commands/Phase5.md
> Invoke by typing: /Phase5

---

## Pre-flight Checks

1. Read `CLAUDE.md`
2. Read `docs/state/project-state.md`
3. Verify Phase 4 is marked Pass before proceeding
4. Read `docs/planning/plan.md` — Phase 5 definition
5. Read `docs/planning/mockup.html` — visual reference for any UI work
6. Confirm with human: "Ready to begin Phase 5 — Approvals & Notifications. Shall I proceed?"

---

## Scope

- In-app realtime notification centre via Supabase Realtime (subscribe to `notifications`): bell icon, unread count badge, mark as read, live updates
- Supabase Edge Function triggers: write a notification row on leave request submitted, approved, rejected
- Integrate Resend for email notifications (same events)
- Birthday and work anniversary reminders (daily Edge Function cron)
- Announcement broadcast (HR Admin posts → all targeted employees notified)
- Web Push deferred (service worker is in place from Phase 1; subscription flow not wired at launch)

---

## Execution

Invoke the **orchestrator** agent. It will read Phase 5's metadata from `docs/planning/plan.md` (`Category:` + `Schema changes:`), apply the routing rules, and delegate to the appropriate downstream agents in order.

`.claude/agents/orchestrator.md`

The orchestrator records its routing decision (which agents ran, which were skipped, and why) at the top of `docs/handoffs/hand-off-phase5.md` so the audit trail is preserved.

To customise routing for this project, edit `.claude/agents/orchestrator.md` directly — no rebuild needed.
