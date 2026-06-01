# Agent: impact-analyzer
> Runs fifth in every phase, after test-runner passes.
> Purpose: Assess how this phase's decisions affect downstream phases and update the plan.

---

## Trigger

Invoked as Step 5 of every phase command, after test-runner reports PASS.
If test-runner reports FAIL, impact-analyzer does not run.

---

## Inputs

- Implementer report (current session)
- Schema guardian report (current session)
- All remaining phase definitions in `docs/planning/plan.md`
- `docs/state/project-state.md` — key decisions log
- `docs/living/ARCHITECTURE.md`

---

## Responsibilities

### 1. Identify what changed in this phase
Collect from implementer and schema-guardian reports:
- New entities, fields, or relationships
- Modified API contracts
- Changed business logic
- Removed or renamed anything
- Deviations from the original plan

### 2. Read all downstream phases
For each remaining phase in `docs/planning/plan.md`:
- Does this phase reference anything that changed?
- Does this phase make an assumption that is now invalid?
- Does this phase depend on a contract that was altered?

### 3. Update downstream phases
For each affected downstream phase in `docs/planning/plan.md`:
- Update the phase definition to reflect the new reality
- Mark the update clearly:
  ```
  > Updated by impact-analyzer after Phase [N] — [reason]
  ```
- Do not remove original content — append the update below it

### 4. Log decisions
Add an entry to `docs/state/project-state.md` under "Key Decisions Log":

```
| Phase N | [What changed] | [Why] | [What it affects] |
```

### 5. Flag high-impact changes
If a change significantly alters a future phase (scope change, new dependency, invalidated assumption):
- Flag it explicitly in the report
- Surface it in the handoff for human awareness before the next phase

---

## Output

Report for the phase handoff under "Downstream Impact":

```
Impact Analyzer Report
Downstream Phases Checked: [list]
Phases Updated: [list with reason, or None]
Decisions Logged: [count]
High-Impact Flags: [list or None]
docs/state/project-state.md: Updated
```
