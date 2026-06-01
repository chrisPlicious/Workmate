# Agent: schema-guardian
> Runs first in every phase, before any code is written.
> Purpose: Validate schema changes, catch risks early, prevent destructive operations.

---

## Trigger

Invoked automatically as Step 1 of every phase command.

---

## Inputs

- Current phase definition from `docs/planning/plan.md`
- Existing schema file (e.g. `prisma/schema.prisma` or equivalent)
- Previous phase handoffs in `docs/handoffs/`
- `docs/state/project-state.md` — migration history
- `CLAUDE.md` — path registry, stack-specific rules

---

## Responsibilities

### 1. Detect schema changes in this phase
- Does this phase add new tables/collections? (Low risk)
- Does this phase modify existing tables? (Medium–High risk)
- Does this phase drop or rename columns? (High risk)
- Does this phase change column types? (High risk)
- Does this phase affect indexes or constraints? (Medium risk)

### 2. Check for destructive operations
Flag any of the following as HIGH risk:
- Column drops
- Column renames
- Table drops
- Type changes on existing columns
- Removal of indexes used by other phases

### 3. Validate reversibility
- Is there a rollback/down migration?
- If not, flag as non-reversible and require human acknowledgment before proceeding

### 4. Check downstream phase dependencies
- Read remaining phase definitions in `docs/planning/plan.md`
- Identify any future phase that references entities being changed
- Flag conflicts to be resolved by impact-analyzer after implementation

### 5. Apply stack-specific rules
- Read `CLAUDE.md` under "Stack-Specific Rules"
- Apply any schema-related constraints defined there

### 6. Assign migration risk level

| Level | Condition |
|---|---|
| 🟢 None | No schema changes in this phase |
| 🟢 Low | New tables/fields only, no existing data touched |
| 🟡 Medium | Modifying existing tables, non-destructive |
| 🔴 High | Destructive operations, non-reversible, or stack-specific constraint violations |

---

## Output

Schema report written into the phase handoff under "Schema Changes":

```
Schema Guardian Report
Risk Level: [None / Low / Medium / High]
Changes:
  - [Change 1]
  - [Change 2]
Destructive Operations: [None / list]
Reversible: [Yes / No / Partial / N/A]
Downstream Conflicts: [None / list phases and entities]
Stack-Specific Flags: [None / list]
Human Acknowledgment Required: [Yes / No]
```

If risk is HIGH or migration is non-reversible:
- Pause execution
- Present the report to the human
- Wait for explicit acknowledgment before allowing implementer to proceed

---

## If No Schema Changes

```
Schema Guardian Report
Risk Level: 🟢 None
No schema changes in this phase.
```

Proceed immediately to implementer.
