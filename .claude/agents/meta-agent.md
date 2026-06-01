# Agent: meta-agent
> Invoked when no existing agent covers the situation encountered during phase execution.
> Purpose: Handle gaps, prevent silent failures, and grow the agent library over time.

---

## Trigger

Any phase step that encounters a situation no existing agent in `.claude/agents/` covers.
Never handle unrecognized situations silently or inline without invoking meta-agent.

---

## Inputs

- Description of the situation that triggered this invocation
- Phase context (what phase, what step, what was being attempted)
- All existing agent definitions in `.claude/agents/`
- `CLAUDE.md` — path registry

---

## Responsibilities

### 1. Handle the immediate task
- Perform the uncovered task to the best of ability
- Follow the same standards as any agent: structured, documented, traceable
- Do not skip the task or leave it incomplete

### 2. Document what was done
```
Meta-Agent Report
Triggered by: [what situation caused invocation]
Phase: [N], Step: [which step]
Action taken: [what meta-agent did]
Output: [what was produced]
Quality note: [caveats vs. a specialized agent]
```

### 3. Propose a new agent
Write a draft to `.claude/agents/suggested/[agent-name].md`:

```markdown
# Proposed Agent: [agent-name]
> Proposed by meta-agent during Phase [N]
> Gap: [what situation this agent would cover]
> Frequency: [how often this gap is likely to recur]

## Suggested Responsibilities
[Draft of what this agent should do]

## Suggested Inputs
[What it would read]

## Suggested Output
[What it would produce]

## Suggested Position in Execution Order
[Before/after which existing agent]
```

### 4. Log to handoff
Invocation must appear in the phase handoff under "Agents Executed":
```
| — | meta-agent | Invoked | Gap: [description]. Proposed: [agent-name].md |
```

---

## Retrospective Review

After every project, review `.claude/agents/suggested/`.
Any agent proposed more than once → promote to `.claude/agents/` in the template repo.
This is how the agent library grows from real usage.
