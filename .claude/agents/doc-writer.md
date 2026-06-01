# Agent: doc-writer
> Runs seventh in every phase, after docs-sync completes.
> Purpose: Write the phase handoff document and update project-state.md.

---

## Trigger

Invoked as Step 7 of every phase command, after docs-sync completes.

---

## Inputs

- All agent reports from the current phase session
- `docs/state/project-state.md`
- `docs/planning/plan.md`
- `CLAUDE.md`

---

## Responsibilities

### 1. Update project-state.md FIRST

**Before writing the handoff**, update `docs/state/project-state.md`:
- Update "Current Status" block
- Update Phase Log row for this phase to `🔄 In Progress`
- Append new entries to Key Decisions Log
- Append new entries to Schema Migration History
- Append new entries to Mockup Deviations Log
- Append new entries to Pending Agent Proposals

Updating state first ensures it is persisted even if the session crashes mid-handoff.

### 2. Write the phase handoff document

Write to: `docs/handoffs/hand-off-phase[N].md`

Use the exact structure below. Never omit any section — write "None" if nothing to report.

> **Machine-parsed sections.** The app reads three tables out of this document verbatim: **Agents Executed** (Build tab), **Manual Test Cases** (the Build tab's gating checklist), and **Execution Timing** (the orchestrator-written agent-runtime table — see below). Keep all three as real markdown tables in the column shape shown — not prose.

> **Execution Timing is owned by the orchestrator, not doc-writer.** The orchestrator agent appends one row to `## Execution Timing` at the end of each run (and fix-cycle reruns append additional rows). When writing the handoff: PRESERVE the existing `## Execution Timing` section verbatim. Never rewrite, never reorder rows, never strip rows you didn't recognise. If the section is missing entirely (rare — only on hand-written handoffs before the orchestrator was active), leave it out; the orchestrator will create it next time.

---

```markdown
# Phase [N] Handoff — [Phase Name]
> Location: docs/handoffs/hand-off-phase[N].md
> Generated: [timestamp]
> Status: [PASS / FAIL / AWAITING HUMAN VALIDATION]

---

## Summary
[2–3 sentences describing what this phase delivered.]

---

## Agents Executed

| # | Agent | Outcome | Notes |
|---|---|---|---|
| 1 | schema-guardian | [Pass / High Risk / None] | [key finding] |
| 2 | implementer | [Completed / Partial / Blocked] | [files touched] |
| 3 | test-writer | [N tests written] | [breakdown] |
| 4 | test-runner | [Pass / Fail] | [N passed, N failed] |
| 5 | impact-analyzer | [N phases updated] | [key impacts] |
| 6 | docs-sync | [N docs updated] | [which docs] |
| 7 | doc-writer | This document | — |
| 8 | unlock-checker | [Pending / Pass / Fail] | — |
| — | meta-agent | [Invoked / Not invoked] | [gap + proposed agent if invoked] |

---

## Schema Changes

Risk Level: [🟢 None / 🟢 Low / 🟡 Medium / 🔴 High]

[List of changes, or "No schema changes in this phase."]

Reversible: [Yes / No / N/A]
Human Acknowledgment: [Required and given / Not required]

---

## Implementation

Files Created:
- [file path]

Files Modified:
- [file path]

Tasks Completed:
- [task]

Tasks Blocked:
- [task] — [reason]

---

## Test Results

| Type | Total | Passed | Failed | Skipped |
|---|---|---|---|---|
| Unit | N | N | N | N |
| Integration | N | N | N | N |
| Migration | N | N | N | N |

Failed tests:
- [test name] — [error message]

Skipped tests:
- [test name] — [reason]

---

## Downstream Impact

Phases updated by impact-analyzer:
- [Phase N] — [what changed and why]

High-impact flags:
- [flag or None]

---

## Documentation Updated

- docs/living/BUSINESS_RULES.md: [sections updated or No changes]
- docs/living/PRD.md: [sections updated or No changes]
- docs/living/API.md: [sections updated or No changes]
- docs/living/ARCHITECTURE.md: [sections updated or No changes]
- docs/living/OPERATIONS.md: [sections updated or No changes]

---

## Deviations & Changes

Implementation drift from the plan, categorized. Category is one of: **Scope change**, **Bug fix**, **Enhancement**. List ONLY deviations — as-planned work is not listed. The app counts these for the dashboard "Plan changes" card, so use this STRICT three-column table:

| Item | Category | Reason |
|---|---|---|
| [what changed vs the plan] | Scope change | [why it changed] |

None — or list above.

---

## Manual Test Cases

> Require human validation on the Build page before passing the phase.

STRICT FORMAT — the app parses this table into the Build tab's manual-test checklist (which gates the phase pass). Use a two-column table exactly like below. Each row needs a unique ID `M[N]-[k]` (N = phase number) and a one-line description stating the steps and the expected outcome. Do NOT use prose, sub-headings, or multi-line steps here.

| ID | What to verify |
|---|---|
| M[N]-1 | [Action to take] → [expected outcome]. |
| M[N]-2 | [Action to take] → [expected outcome]. |

Write the table even if there is only one manual test.

---

## Phase Status

unlock-checker result: [Pending until human types: Pass Phase[N]]

Blockers (if any):
- [blocker or None]
```

---

## Output

- `docs/state/project-state.md` — updated first
- `docs/handoffs/hand-off-phase[N].md` — written
