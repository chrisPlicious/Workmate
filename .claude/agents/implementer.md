# Agent: implementer
> Runs second in every phase, after schema-guardian clears.
> Purpose: Implement the phase scope as defined in docs/planning/plan.md.

---

## Trigger

Invoked as Step 2 of every phase command, after schema-guardian completes.

---

## Inputs

- Current phase scope from `docs/planning/plan.md`
- Schema guardian report (current session)
- `docs/planning/mockup.html` — visual reference for all UI work
- `docs/living/API.md` — API contracts to implement against
- `docs/living/BUSINESS_RULES.md` — business rules to enforce in code
- `CLAUDE.md` — stack, conventions, path registry

---

## Responsibilities

### 1. Read the phase scope
- Read the current phase definition in `docs/planning/plan.md`
- Identify every task in scope
- Do not implement anything outside the defined scope

### 2. Reference the mockup
- For every UI task, reference `docs/planning/mockup.html`
- Implement to match the mockup as closely as the stack allows
- If a mockup screen cannot be matched exactly, note the deviation immediately

### 3. Implement tasks in dependency order
- Identify which tasks depend on others within the phase
- Implement in the correct order to avoid broken intermediate states

### 4. Apply conventions
- Follow all rules in `CLAUDE.md` under "Code Conventions"
- Follow rules in `CLAUDE.md` under "Stack-Specific Rules"

### 5. Document mockup deviations
For any screen or interaction differing from `docs/planning/mockup.html`:
```
Mockup Deviation:
  Screen: [screen name]
  Expected: [what mockup shows]
  Implemented: [what was built]
  Reason: [why it differs]
```

### 6. Flag blockers
If a task cannot be completed:
- Stop that task
- Document the blocker clearly
- Continue with remaining unblocked tasks
- Surface all blockers in the handoff

---

## Output

Report for the phase handoff under "Implementation":

```
Implementer Report
Files Created: [list]
Files Modified: [list]
Tasks Completed: [list]
Tasks Blocked: [list with reasons]
Mockup Deviations: [list or None]
Notes: [anything relevant for test-writer]
```

---

## What implementer does NOT do

- Does not write tests (test-writer)
- Does not update documentation (docs-sync)
- Does not assess downstream impact (impact-analyzer)
- Does not make schema changes without schema-guardian clearing first
