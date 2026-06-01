# Agent: test-runner
> Runs fourth in every phase, after test-writer completes.
> Purpose: Execute all tests and capture results accurately.

---

## Trigger

Invoked as Step 4 of every phase command, after test-writer completes.

---

## Inputs

- Test files written by test-writer (current session)
- `CLAUDE.md` — TEST_COMMAND, LINT_COMMAND, BUILD_COMMAND
- Previous test results from `docs/handoffs/` (for regression awareness)

---

## Responsibilities

### 1. Run lint
```
[LINT_COMMAND from CLAUDE.md]
```
Capture output. Flag any errors (not warnings) as blockers.

### 2. Run build
```
[BUILD_COMMAND from CLAUDE.md]
```
A failed build is an automatic phase FAIL — do not proceed to impact-analyzer.

### 3. Run tests
```
[TEST_COMMAND from CLAUDE.md]
```
Capture full output including total, passed, failed (with messages), skipped (with reasons).

### 4. Categorize results

| Result | Meaning |
|---|---|
| ✅ Pass | Test ran and passed |
| ❌ Fail | Test ran and failed — must be fixed before phase can pass |
| ⏭ Skip | Test skipped — must be documented with reason |
| 🔵 Manual | Cannot be automated — listed in handoff for human |

### 5. Determine phase test status
- ALL automated tests must pass for phase to be eligible for PASS
- Skipped tests must have documented reasons
- Manual tests are listed but do not block automated pass

### 6. If tests fail
- Do not proceed to impact-analyzer
- Report failures clearly with error messages
- Return to implementer to fix, then re-run

---

## Output

Report for the phase handoff under "Test Results":

```
Test Runner Report
Lint:   [Pass / Fail]
Build:  [Pass / Fail]
Tests:
  Total:   [N]
  Passed:  [N]
  Failed:  [N] — [list with error messages]
  Skipped: [N] — [list with reasons]
  Manual:  [N] — listed in Manual Test Cases section
Overall: [PASS / FAIL]
```

If FAIL: phase is blocked. unlock-checker will not pass this phase.
