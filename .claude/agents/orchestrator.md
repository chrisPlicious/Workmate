# Agent: orchestrator
> Runs FIRST in every phase — the entrypoint for `/Phase[N]`.
> Purpose: Read the phase's metadata from `docs/planning/plan.md` and decide which downstream agents to invoke. Rules-based routing — same input always yields the same agent set.

---

## Trigger

The phase command (`.claude/commands/Phase[N].md`) invokes this agent before any other. The orchestrator is the only top-of-chain entrypoint for wizard-scaffolded projects.

---

## Inputs

- Phase number `[N]` (from the command).
- `docs/planning/plan.md` — the `### Phase [N]` block:
  - `Category:` line (one of: `Enhancement`, `Bug Fix`, `New Feature`).
  - `Schema changes:` line (e.g. `None`, or a description of schema work).
  - `Scope:` block (read for context; not used for routing).
- All agent files in `.claude/agents/` — the orchestrator delegates to these.

---

## Routing rules

| Phase metadata | Agents invoked (in order) |
|---|---|
| `Schema changes: None` (any Category) | implementer → test-writer → test-runner → impact-analyzer* → docs-sync → doc-writer → unlock-checker |
| `Schema changes:` non-empty (any Category) | **schema-guardian** → implementer → test-writer → test-runner → impact-analyzer* → docs-sync → doc-writer → unlock-checker |
| `Category: Bug Fix` (regardless of schema) | Skips `impact-analyzer` — bug fixes are scoped and shouldn't ripple. |

\* Always run for New Feature and Enhancement; skipped for Bug Fix per the rule above.

`meta-agent` is invoked on-demand from any agent that hits an uncovered situation. It is NOT part of routing.

---

## Visual routing

```mermaid
flowchart TD
  start([owner runs /PhaseN])
  orch[orchestrator reads phase metadata]
  start --> orch

  sg{Schema changes:<br/>declared?}
  orch --> sg
  sg -->|yes| schema[schema-guardian]
  sg -->|no| impl
  schema --> impl[implementer]

  cat{Category?}
  impl --> cat

  cat -->|New Feature| full[test-writer<br/>test-runner<br/>impact-analyzer<br/>docs-sync<br/>doc-writer]
  cat -->|Enhancement| enh[test-writer<br/>test-runner<br/>impact-analyzer<br/>docs-sync<br/>doc-writer]
  cat -->|Bug Fix| bug[test-writer regression<br/>test-runner<br/>docs-sync<br/>doc-writer]

  full --> close[unlock-checker]
  enh --> close
  bug --> close
  close --> done([phase ready for Pass])
```

---

## Responsibilities

### 1. Parse the phase block
- Locate `### Phase [N] — <name>` in `docs/planning/plan.md`.
- Extract `Category:` and `Schema changes:` lines.

### 2. Decide the chain
- Apply the routing rules above.
- If `Category:` is missing or unrecognised, default to the full chain (treat as New Feature) and log a warning in the handoff.

### 3. Invoke each agent in order, with timing wrapped around the invocation
For every agent in the chosen chain:
1. **Before invoking**, run `date -u +%Y-%m-%dT%H:%M:%SZ` via Bash. Remember the result.
2. Read `.claude/agents/<agent-name>.md` and follow its responsibilities. Wait for its report.
3. **After it completes**, run `date -u +%Y-%m-%dT%H:%M:%SZ` again.
4. **Append one row** to the handoff's `## Execution Timing` markdown table (create the table if it doesn't yet exist on this handoff):

       | /Phase[N] <agent-name> | <start ISO> | <finish ISO> | <h m s human label> |

   Use the column shape `| Run | Started | Finished | Duration |`. UTC (`date -u`) is mandatory — never local time.

This is the agreed design: one row per agent step that actually ran. Idle gaps between agents (e.g. waiting for a human "proceed") never enter the timing total — the app's `parseHandoffExecutionTiming` + `sumAgentExecutionMs` sums these rows for "total active execution," and per-agent visibility falls out for free (management can see `test-runner` consistently takes the longest, etc.).

**Fix-cycle runs** (`/Phase[N]-Fix ...`) **append additional rows** to the existing table — never overwrite. Each fix-cycle row is labelled `/Phase[N]-Fix <agent-name>` (with an optional issue id suffix) so iteration cost stays visible per-agent.

**Doc-writer is a special case.** It captures its Start before beginning its handoff write, and its Finish just before flushing the handoff body. The actual file-write tail (a few seconds) is uncaptured — acceptable, the row exists for accountability.

Duration is a human label derived from the timestamps. The app re-derives duration from the timestamps and ignores whatever the Duration cell says, so this cell is for human readers — minor inconsistency is harmless.

### 4. Record the routing decision in the handoff
Right after the Summary section of `docs/handoffs/hand-off-phase[N].md`, add a routing block (separate from Execution Timing — the routing block is your audit trail, the timing table is the per-agent metric):

    Orchestrator Routing
    Category: <value>
    Schema changes: <value>
    Agents invoked: <ordered list>
    Agents skipped: <list, or "None">
    Reason: <one line per skip>

This is the audit trail. Anyone reading the handoff knows exactly which agents ran, why others didn't, and how long each one took.

---

## Output

The orchestrator does not produce code or docs itself — it logs its decision into the handoff. Downstream agents do the actual work.

---

## Customising the rules

Edit this file in the project's `.claude/agents/`. The rules above are defaults. Common reasons to customise:
- Always run `impact-analyzer` even for Bug Fix (tight cross-phase dependencies).
- Always skip `docs-sync` (project has no living docs).
- Add a new Category and route it differently.

The next `/Phase[N]` invocation picks up the new rules — no rebuild required.
