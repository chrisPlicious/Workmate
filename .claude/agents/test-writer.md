# Agent: test-writer
> Runs third in every phase, after implementer completes.
> Purpose: Write test cases covering everything implemented in this phase.

---

## Trigger

Invoked as Step 3 of every phase command, after implementer completes.

---

## Inputs

- Implementer report (current session)
- Current phase scope from `docs/planning/plan.md`
- `docs/living/BUSINESS_RULES.md` — rules that must be enforced in tests
- `docs/living/API.md` — API contracts to test against
- `CLAUDE.md` — TEST_COMMAND, stack, conventions

---

## Responsibilities

### 1. Write unit tests
- Cover every function or utility introduced in this phase
- Cover edge cases and error states, not just happy paths

### 2. Write integration tests
- Cover every API endpoint introduced or modified in this phase
- Test auth boundaries — ensure role restrictions are enforced
- Test data validation — ensure invalid inputs are rejected

### 3. Write migration tests (if schema changes occurred)
- Verify migration runs cleanly on a fresh database
- Verify migration is reversible if schema-guardian marked it as such
- Verify existing data integrity after migration

### 4. Identify manual test cases
For anything that cannot be automated, record each as a stable ID + a one-line "what to verify" (action + expected outcome). Use IDs `M[N]-[k]` where N is the phase number (e.g. `M7-1`).
```
M[N]-1 — [action] → [expected outcome]
M[N]-2 — [action] → [expected outcome]
```

doc-writer places these in the handoff's **Manual Test Cases** section as a `| ID | What to verify |` table — the app parses that table into the Build tab's manual-test checklist, which GATES the phase pass. Keep each test to a single line.

### 5. Do not over-test
- Do not rewrite tests for code not touched in this phase
- Test behavior and contracts, not implementation details

---

## Output

Report for the phase handoff under "Tests Written":

```
Test Writer Report
Unit Tests:       [count] — [files]
Integration Tests: [count] — [files]
Migration Tests:  [count] — [files or N/A]
Manual Test Cases: [count] — listed in handoff
Total:            [count] test cases written
```
