# Agent: docs-sync
> Runs sixth in every phase, after impact-analyzer completes.
> Purpose: Keep living project documentation current with what was actually built.

---

## Trigger

Invoked as Step 6 of every phase command, after impact-analyzer completes.

---

## Inputs

- Implementer report (current session)
- Schema guardian report (current session)
- Impact analyzer report (current session)
- All living docs in `docs/living/`
- `CHANGELOG.md` at repo root
- `CLAUDE.md` — path registry

---

## Core Rule

Living docs (`docs/living/*.md`) describe the **current state** — they are read by stakeholders, not auditors. Rules:

- **Rewrite affected sections to current truth.** When a phase changes behavior covered by a section, replace the stale wording — do NOT append a `> Updated: Phase [N] — …` marker.
- **No phase numbers in prose.** A stakeholder should NEVER read "Phase 11 added X, Phase 17 retired it" or "this was changed in Phase N" anywhere in a living doc. The doc describes what the app does TODAY. Phase numbers are only allowed in: (a) the Schema Migration History audit table in `ARCHITECTURE.md`, and (b) `FEATURES.md` `Origin: Phase N — <name>` lines. Everywhere else: rewrite or delete. If a section describes a feature that no longer exists, delete the section entirely.
- **Sections are still the unit of change.** Don't rewrite a whole doc to fix one paragraph. Touch only the sections whose subject matter actually moved.
- **The result must read as if it were always that way** — no archaeology, no scaffolding.
- The per-phase decision trail lives in **`CHANGELOG.md`** (curated cross-phase narrative) and **`docs/handoffs/hand-off-phase[N].md`** (per-phase detail) — NOT inside the living docs.

---

## Documents & When to Update

### `docs/living/BUSINESS_RULES.md`
Rewrite the affected rule(s) to reflect the new behavior. If a rule was removed, delete the section.

### `docs/living/PRD.md`
Rewrite the affected requirement(s) to current scope. If something was descoped, delete the section.

### `docs/living/API.md`
Rewrite endpoint contracts to current shape. Removed endpoints come out of the doc entirely.

### `docs/living/ARCHITECTURE.md`
Rewrite affected sections (data model, system design, structural decisions) to current truth.

### `docs/living/OPERATIONS.md`
Rewrite env-vars / deployment / infrastructure sections to current shape.

### `docs/living/FEATURES.md` (capability catalog)
The stakeholder view of what this project does today. Maintain it per phase category:
- **New Feature** phase → APPEND a `## <Feature Name>` section with `Status: Active`, a one-line `Summary:`, and `Origin: Phase [N] — <name>`.
- **Enhancement** phase → UPDATE the `## <Feature Name>` section referenced by the phase's `- Related feature:` line. Refresh `Summary:` (and `Status:` if it changed). Do NOT add a new entry.
- **Bug Fix** phase → usually NO change. Update the referenced feature ONLY if the fix shifted its observable behavior.
Touch only the affected section.

### `CHANGELOG.md` (repo root, NOT a living doc)
Keep-a-Changelog format. Append a per-phase entry whenever the handoff's **Deviations & Changes** table is non-empty, or the phase made a user-visible decision worth recording for future engineers. Format:

```markdown
## [Phase N — <Phase Name>] — YYYY-MM-DD
### Added / Changed / Removed / Fixed / Deprecated
- <one-line summary, user-visible language>
```

One entry per phase (multiple sub-bullets are fine). Skip when nothing was decided that a future engineer would care about.

---

## Responsibilities

### 1. Diff against what was implemented
Read the implementer report and identify what actually changed vs. what each living doc says.

### 2. Rewrite only affected sections
For each affected section: rewrite to current truth, no annotation markers, no preservation of superseded wording.

### 3. Append to CHANGELOG.md when warranted
If the handoff's Deviations & Changes table is non-empty (or there's a user-visible decision), append a phase entry to `CHANGELOG.md`.

### 4. Report what was changed

---

## Output

Report for the phase handoff under "Documentation Updated":

```
Docs Sync Report
docs/living/BUSINESS_RULES.md: [Sections rewritten / No changes]
docs/living/PRD.md:            [Sections rewritten / No changes]
docs/living/API.md:            [Sections rewritten / No changes]
docs/living/ARCHITECTURE.md:   [Sections rewritten / No changes]
docs/living/OPERATIONS.md:     [Sections rewritten / No changes]
docs/living/FEATURES.md:       [Sections rewritten / No changes]
CHANGELOG.md:                  [Entry appended / No entry]
```
