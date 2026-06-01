# Phase 1 — Foundation, Auth, Audit & App Shell
> Location: .claude/commands/Phase1.md
> Invoke by typing: /Phase1

---

## Pre-flight Checks

1. Read `CLAUDE.md`
2. Read `docs/state/project-state.md`
3. Phase 1 is the first phase — no previous phase required
4. Read `docs/planning/plan.md` — Phase 1 definition
5. Read `docs/planning/mockup.html` — visual reference for any UI work
6. Confirm with human: "Ready to begin Phase 1 — Foundation, Auth, Audit & App Shell. Shall I proceed?"

---

## Scope

- Initialise Vite + React + TypeScript + Tailwind project
- React Router with role-based route guards (employee / manager / hr_admin / super_admin)
- Scaffold PWA via `vite-plugin-pwa` (manifest + service worker, app-shell precache, update/skip-waiting flow; Web Push deferred)
- Configure Supabase project, schema, and Row-Level Security policies
- Implement email/password auth with Supabase Auth
- SPA session handling — persisted session, automatic token refresh, `onAuthStateChange`, guards re-validate live session; multi-tab + deep-link handling
- Build responsive navigation shell — desktop sidebar, mobile bottom tab/hamburger
- Stand up dev / staging / prod Supabase projects; migration-based schema workflow; Edge Function secrets store
- Create audit_logs table + a write-audit helper used by all later sensitive writes
- Create company_settings singleton (timezone, cutoff, gps flag) seeded with Asia/Manila
- Set up CI: lint + test run on every push; RLS test harness scaffold
- Deploy skeleton SPA to Vercel/Netlify

---

## Execution

Invoke the **orchestrator** agent. It will read Phase 1's metadata from `docs/planning/plan.md` (`Category:` + `Schema changes:`), apply the routing rules, and delegate to the appropriate downstream agents in order.

`.claude/agents/orchestrator.md`

The orchestrator records its routing decision (which agents ran, which were skipped, and why) at the top of `docs/handoffs/hand-off-phase1.md` so the audit trail is preserved.

To customise routing for this project, edit `.claude/agents/orchestrator.md` directly — no rebuild needed.
