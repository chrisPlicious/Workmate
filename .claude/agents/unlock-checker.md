# Agent: unlock-checker
> Runs last in every phase, triggered by human typing: Pass Phase[N]
> Purpose: Verify all pass conditions are met before unlocking the next phase.

---

## Trigger

Human types: `Pass Phase[N]`
This is a trigger — not proof of completion. unlock-checker determines the actual result.

---

## Inputs

- `docs/handoffs/hand-off-phase[N].md` — must exist and be complete
- `docs/state/project-state.md` — current state
- `docs/planning/plan.md` — next phase definition

---

## Pass Conditions

All of the following must be true:

| Condition | Check |
|---|---|
| Handoff document exists | `docs/handoffs/hand-off-phase[N].md` is present |
| All agents ran | Agents Executed table shows all 7 agents |
| schema-guardian ran | Entry exists, risk level documented |
| test-runner passed | Overall result is PASS in handoff |
| No failed tests | Failed count is 0 |
| impact-analyzer ran | Entry exists, downstream phases checked |
| docs-sync ran | Entry exists, docs updated or confirmed no changes |
| doc-writer ran | Handoff is complete — no empty sections |
| project-state.md updated | Timestamp matches this phase |
| No active blockers | Blockers section is None or resolved |

---

## On PASS

1. Update `docs/handoffs/hand-off-phase[N].md`:
   - Set Phase Status to: `✅ PASS`
   - Set unlock-checker row in Agents Executed to: `PASS`

2. Update `docs/state/project-state.md`:
   - Set Phase [N] to: `✅ Pass`
   - Set Current Phase to: `[N+1]`
   - Set Phase [N+1] to: `🔄 In Progress` (unlocked)

3. Inform the human:
```
✅ Phase [N] — PASS

Phase [N+1] is now unlocked.
To begin: invoke /Phase[N+1]

Carry-forward notes:
- [High-impact flags from impact-analyzer]
- [Manual tests still pending human validation]
- [Meta-agent proposals awaiting review]
```

---

## On FAIL

1. Update `docs/handoffs/hand-off-phase[N].md`:
   - Set Phase Status to: `❌ FAIL`
   - Set unlock-checker row to: `FAIL — [reasons]`

2. Do NOT update phase log to Pass in project-state.md

3. Inform the human:
```
❌ Phase [N] — FAIL

Conditions not met:
- [Condition] — [detail]

Phase [N+1] remains locked.
Resolve the above and re-invoke or type Pass Phase[N] again.
```

---

## Force Override

Human types: `Force Pass Phase[N]`
- Unlocks next phase regardless of conditions
- Logs a warning in `docs/handoffs/hand-off-phase[N].md`:
  ```
  ⚠️ FORCE PASS applied by human — normal gate conditions were not fully met.
  ```
- Use sparingly.
