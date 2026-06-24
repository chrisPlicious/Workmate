# CLAUDE.md — Workmate
> This file is read automatically at the start of every session.

---

## Project Config

```
PROJECT_NAME:        Workmate
PROJECT_DESCRIPTION: 
STACK_FRONTEND:      
STACK_BACKEND:       
STACK_DATABASE:      
STACK_HOSTING:       
TEST_COMMAND:        npm run test
MIGRATION_COMMAND:   npx prisma migrate dev
LINT_COMMAND:        npm run lint
BUILD_COMMAND:       npm run build
PHASES_TOTAL:        11
```

---

## Path Registry

```
PLAN:             docs/planning/plan.md
MOCKUP:           docs/planning/mockup.html
STATE:            docs/state/project-state.md
HANDOFFS:         docs/handoffs/
BUSINESS_RULES:   docs/living/BUSINESS_RULES.md
PRD:              docs/living/PRD.md
API:              docs/living/API.md
ARCHITECTURE:     docs/living/ARCHITECTURE.md
OPERATIONS:       docs/living/OPERATIONS.md
FEATURES:         docs/living/FEATURES.md
AGENTS:           .claude/agents/
COMMANDS:         .claude/commands/
SUGGESTED_AGENTS: .claude/agents/suggested/
```

---

## On Every Session Start

Before anything else, always:
1. Read `docs/state/project-state.md`
2. Check if the latest handoff in `docs/handoffs/` matches the status in `project-state.md`
3. If they conflict, flag it to the user immediately before doing anything else
4. Greet the user with:
   - Phases completed ✅
   - Current phase 🔄
   - Next phase ⏳
   - Any high-impact flags from the last handoff

---

## Agent Roster

| Agent | File | Runs When |
|---|---|---|
| `schema-guardian` | `.claude/agents/schema-guardian.md` | First — before any code |
| `implementer` | `.claude/agents/implementer.md` | After schema-guardian |
| `test-writer` | `.claude/agents/test-writer.md` | After implementer |
| `test-runner` | `.claude/agents/test-runner.md` | After test-writer |
| `impact-analyzer` | `.claude/agents/impact-analyzer.md` | After test-runner passes |
| `docs-sync` | `.claude/agents/docs-sync.md` | After impact-analyzer |
| `doc-writer` | `.claude/agents/doc-writer.md` | After docs-sync |
| `unlock-checker` | `.claude/agents/unlock-checker.md` | On: Pass Phase[N] |
| `meta-agent` | `.claude/agents/meta-agent.md` | When no existing agent covers a situation |
| `security-reviewer` | `.claude/agents/security-reviewer.md` | On: user says "review security" (runs in Opus) |
| `codebase-reviewer` | `.claude/agents/codebase-reviewer.md` | On: user says "review codebase" (runs in Opus) |

---

## Phase Execution Order

```
1. schema-guardian
2. implementer
3. test-writer
4. test-runner
5. impact-analyzer
6. docs-sync
7. doc-writer
8. unlock-checker
```

---

## Gate Rule

- Human types `Pass Phase[N]` → triggers unlock-checker
- unlock-checker reads `docs/handoffs/hand-off-phase[N].md`, verifies all conditions
- A phase cannot pass while it has manual tests unchecked or **open verification issues**. (Scope is a read-only reference list — it is NOT a gate condition. Issues are the single "can't pass" condition; a scope piece that can't be done is deferred to a later phase in plan.md.)
- `Force Pass Phase[N]` overrides with warning logged to handoff

---

## Fix Rule (verification issues)

- Issues found during manual verification are logged on the Build tab and block the phase gate.
- To fix: write `.claude/commands/Phase[N]-Fix.md` (arg-aware: `/Phase[N]-Fix` = all open issues; `/Phase[N]-Fix <TestID ...>` = specific), then invoke it.
- The fix runs the agent sequence (schema-guardian → implementer → test-writer → test-runner → docs-sync → doc-writer) and writes `docs/handoffs/hand-off-phase[N]-fix.md`.
- Issues reach Claude Code via the app's "Copy fix prompt" relay (paste it into a Claude Code session in the repo). The prompt is staged: report an RCA + proposed fix and stop for a go signal, then ask before committing. After fixing, re-verify in the app and mark each issue resolved.

---

## Meta-Agent Rule

Any uncovered situation → invoke meta-agent, never handle silently.
Log in handoff. Proposal written to `.claude/agents/suggested/`.

---

## Security Review Rule

- When the user says **"review security"**, spawn the `security-reviewer` agent (`.claude/agents/security-reviewer.md`), which runs in **Opus**.
- The agent first invokes the `agent-skills:security-and-hardening` skill, then audits the codebase for security risks and returns a report of findings with concrete suggested edits.
- The agent is **advisory only** — it does not apply edits. The main agent receives the suggested edits, presents them to the user, and on the user's go-signal **applies the suggested edits**.
- Ask before committing (staged-fix convention).

---

## Codebase Review Rule

- When the user says **"review codebase"**, spawn the `codebase-reviewer` agent (`.claude/agents/codebase-reviewer.md`), which runs in **Opus**.
- The agent first invokes the `javascript-typescript:typescript-advanced-types` skill, then reviews the codebase for code strength, validity, and cleanliness, and returns a report of findings with concrete suggested high-level edits.
- The agent is **advisory only** — it does not apply edits. The main agent receives the suggested edits, presents them to the user, and on the user's go-signal **applies the suggested edits**.
- Ask before committing (staged-fix convention).

---

## Docs Sync Rule

Never rewrite entire documents. Surgical section updates only.
Mark every update: `> Updated: Phase [N] — [reason]`

---

## Mockup Deviation Rule

Any deviation from `docs/planning/mockup.html` must be documented in the handoff.
Deviations are not failures — but must be explicit and reasoned.

---

## Code Conventions

```
- Use server actions over route handlers where possible
- All API routes under app/api/
- All server actions under app/actions/
- Env variables: UPPER_SNAKE_CASE
- API response shape: { data, error, meta }
- Never hardcode credentials — always read from process.env
- Commit format: [PhaseN] type: description
```

---

## Stack-Specific Rules

```
- Phase gates: enforced at API level, not just UI level
- Role hierarchy: owner > member > viewer
  Viewer: read-only all screens
  Member: can log agent runs, pass phases (with owner co-sign on warns)
  Owner: full access
```
