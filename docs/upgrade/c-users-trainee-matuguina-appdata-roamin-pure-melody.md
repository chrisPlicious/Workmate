# Plan — PH HRMS Localization: Gap Doc + Phased Roadmap (Haiku-authored, Claude-validated)

## Context

Workmate (myhr) is an HRMS at the end of its initial build (Phases 1–11: auth, directory,
leave, attendance, approvals, payslip-email bridge, onboarding, dashboards, AI assistants).
A research reference — `docs/upgrade/HRMS_Philippines_Functionalities.md` (Philippine statutory + functional
spec, June 2026) — was supplied. The user wants Workmate matched against Philippine HRMS
standards and a localization plan produced.

**Why:** Workmate's modules are PH-flavored but not PH-compliant. Leave types are generic
(Emergency/Sick/Vacation) not statutory; there is no payroll computation (payslips arrive by
email from an external system); the employee master lacks government IDs and compensation;
there is no offboarding/COE; data-privacy controls cover audit/RLS but not RA 10173
consent/data-subject-rights/retention. Goal: a single source-of-truth document that (a) states
the gap, (b) brainstorms direction, and (c) lays a dependency-ordered roadmap to full PH
localization **including a full payroll engine**.

## Decisions (from brainstorm Q&A)

- **Payroll = IN SCOPE.** Build full PH engine: SSS 15%+EC / PhilHealth 5% / Pag-IBIG 2+2 /
  BIR TRAIN withholding / 13th month / pay premiums / bank file + government compliance reports.
  (Note: today payslips are external/email-delivered — this is a major new capability, not a tweak.)
- **All four localization areas in scope:** statutory leaves, 201-file completeness,
  offboarding + COE, RA 10173 privacy hardening.
- **Output:** a gap-analysis + brainstorm doc **and** a phased roadmap, in one document.
- **Authoring process:** Claude does NOT write the document. A **Haiku agent** writes it; Claude
  validates against this brief + codebase ground truth; on failure, Claude returns it to the
  same Haiku agent (via SendMessage) with specific corrections and re-validates. Loop until pass.

## Deliverable

**File (Haiku writes):** `docs/planning/ph-hrms-localization-roadmap.md`

**Required sections:**
1. **Executive summary** — what Workmate is today, what "PH-compliant" requires, the headline gaps.
2. **Gap analysis matrix** — module-by-module: Reference wants / Workmate has / status (✅/🟡/❌) / gap.
   Must use the ground-truth facts below (no invented features).
3. **Brainstorm & recommendations** — sequencing logic, build-vs-reuse calls, risks (esp. payroll
   duplicating/replacing the external payslip bridge; statutory-rate maintenance burden; RA 10173
   penalties), open questions for the user.
4. **Phased roadmap (Phase 12+)** — each phase: goal, scope bullets, key schema/RPC/UI changes,
   **AI-assistant impact** (new read tools / confirmable actions / system-prompt rules for
   `ai-chat` + `ai-confirm-action`), dependencies, acceptance criteria, statutory references.
   Use the skeleton below.
5. **Out of scope (deferred)** — Recruitment/ATS, Performance Management, LMS, full Benefits
   admin (HMO/insurance) — explicitly listed as not in this roadmap.
6. **Compliance maintenance note** — annual rate/holiday/bracket update cadence (per source doc §9.2).

## Ground-truth facts Haiku MUST use (verified against codebase)

- **DB:** Supabase/Postgres, migrations in `supabase/migrations/`. RLS on all tables;
  `current_user_role()` helper; `write_audit()` + `audit_logs` (before/after, source enum
  web/ai_assistant/system) already exist.
- **Roles:** enum `user_role` = employee | manager | hr_admin | super_admin (only 4). No
  payroll_admin / finance / compliance roles. No field-level masking.
- **Employee master (`public.users`):** id, email, full_name, role, department_id, manager_id,
  position, phone, avatar_url, hire_date, birthday, is_active, deleted_at, web_push_subscription.
  **Missing:** SSS/TIN/PhilHealth/Pag-IBIG numbers, salary/compensation, employment type
  (regular/probationary/casual/contractual), civil status, address, dependents, beneficiaries,
  emergency contacts, document storage.
- **Leave (`supabase/migrations/20260602000000_phase3_leave.sql` + later):** strong engine —
  `leave_types`, `leave_requests`, `leave_balances`, `holidays`; hours-based (8h/day, half=4h);
  multi-stage approval, no-pay leave, vacation advance days; atomic submit/approve/reject/cancel
  RPCs with balance locking + audit. BUT: **flat annual grant** (`entitled_hours`), no accrual,
  no eligibility gating, no cash conversion. Seeded types = Emergency(22h)/Sick(36h)/Vacation(73h)
  — NOT PH statutory. No SIL, maternity, paternity, solo-parent, gynecological, VAWC.
- **Holidays:** `holidays` table = date/name/is_recurring only. **No** regular-vs-special-non-working
  distinction, no rest-day config, no premium logic.
- **Attendance:** clock in/out, team attendance, attendance report. No shift scheduling, no
  OT/NSD/holiday/rest-day premium computation, no regional minimum-wage table.
- **Payroll:** **none.** Payslips are delivered by email (Phase 6 "Payslip Email Notification
  Bridge") and rendered in `PayslipViewerPage` from `notifications.metadata.html_body` (sandboxed
  iframe). No gross/deduction/net computation, no statutory deductions, no 13th month, no
  R3/RF1/MCRF/1601-C/2316/alphalist.
- **company_settings:** singleton — timezone Asia/Manila, attendance_cutoff_time, gps_required,
  email_provider_config, payslip_sender_allowlist, ai_rate_limit_per_user_per_day. (Good home for
  configurable statutory rates / pay-cycle settings.)
- **Privacy:** audit logs ✅, RLS ✅, RBAC ✅. Missing: consent records, data-subject rights
  (export/erasure/portability), retention/secure-deletion policy, field-level masking of
  salary/medical, breach register, DPO contact.
- **AI assistant (chatbot):** two Supabase edge functions. `ai-chat` (Claude-backed knowledge +
  read tools) = `index.ts`, `system-prompt.ts`, `tools.ts`, `tool-handlers.ts`, `utils.ts`,
  `types.ts`; fetches leave balances/attendance/payslips/leave types/calendar/pending requests/
  onboarding; role-scoped. `ai-confirm-action` = transactional executor (submit leave, clock,
  single + bulk leave-credit allocation) with JWT + role checks, idempotency, audit trail,
  before/after snapshots, RPC-per-action. **Every new module must extend the chatbot** — new read
  tools, new confirmable actions, and new system-prompt rules — or the assistant goes stale.
- **Chatbot security invariants — Haiku MUST encode these in EVERY phase's AI-assistant impact
  (they override any "system-prompt rule masking" phrasing in the skeleton below):**
  1. **Access control is server-side, never prompt-side.** Field masking (salary / gov-IDs /
     medical reasons) and role gating are enforced in the `ai-chat` tool handler / RPC / RLS, so an
     unauthorized role's tool call NEVER returns the field into model context. System-prompt rules
     are defense-in-depth only — never the security boundary. (Prompt masking is bypassable via
     injection; an RA 10173 breach is a criminal offense — ₱500k–4M + imprisonment.)
  2. **Confirmable actions reuse `ai-confirm-action`** (JWT + role check + idempotency + audit +
     before/after snapshot + RPC-per-action) — no ad-hoc write paths. High-risk actions (payroll
     run, statutory-report generation) are **preview / dry-run only** from chat; the actual commit
     stays in UI with co-sign. Bulk-sensitive output (reports containing every employee's
     salary/gov-IDs) goes to a **secure download**, never rendered in the chat body.
  3. **Statutory-rate answers read live config** (`company_settings` / rate tables) at call time —
     never hardcoded in the system prompt (else the chatbot goes stale the moment rates update).
  4. **The conversation store is in-scope for privacy.** `ai_conversations` accumulates SPI
     (salary, gov-IDs, and medical / VAWC / gynecological leave reasons the model echoes back) →
     it is covered by RA 10173 retention / export / erasure (Phase 18). SPI leave reasons are NOT
     persisted or rendered in the transcript.
  5. **Every phase's acceptance criteria include a chatbot leakage / eval test** — e.g., an
     `employee` role cannot extract a peer's salary, gov-ID, or medical leave reason by any phrasing.
- **PH statutory figures** come from `docs/upgrade/HRMS_Philippines_Functionalities.md` — Haiku must read that
  file and cite rates/days/laws FROM it (SSS RA 11199, PhilHealth RA 11223, Pag-IBIG HDMF Circ 460,
  BIR TRAIN RA 10963, 13th-month PD 851, SIL PD 442, maternity RA 11210, paternity RA 8187, solo
  parent RA 8972/11861, gynecological RA 9710, VAWC RA 9262, privacy RA 10173). Treat all rates as
  configurable + verify-before-use (source disclaimer).

## Roadmap skeleton (Haiku expands each; dependency-ordered)

> Apply the **Chatbot security invariants** (ground-truth section above) to every phase's
> *AI assistant* item. Where a bullet below still says "system-prompt rule masking", read it as
> "server-side masking in the tool/RPC, prompt rule as defense-in-depth" — Invariant 1 wins.

- **Phase 12 — Employee Master / 201-file completeness.** Gov IDs (SSS/TIN/PhilHealth/Pag-IBIG +
  format validation), salary structure, employment type, civil status, address, dependents,
  beneficiaries, emergency contacts, document storage (Supabase Storage). Foundational for payroll,
  leaves eligibility, offboarding. Lays groundwork for field-level masking.
  *AI assistant:* read tool for own 201-profile completeness ("what's missing from my file?");
  HR-scoped action to update employee gov IDs/employment fields; **server-side field-masking of
  salary/gov-IDs in the read tool/RPC** so non-authorized roles never receive the fields (per
  Invariant 1 — prompt rule is defense-in-depth only). **NOTE: the masking/RBAC enforcement for
  gov-IDs introduced here must ship in this phase, not be deferred to Phase 18** (see Phase 18).
- **Phase 13 — Statutory Leave Localization.** PH leave types + accrual engine (SIL on
  anniversary/Jan 1), eligibility gating (1-yr service for SIL/solo-parent; DSWD ID; sex-based for
  maternity/gynecological; service-lookback for gynecological), cash conversion rules
  (convertible vs non-convertible e.g. gynecological). Extends existing leave engine; consumes
  Phase 12 fields (hire_date, sex, solo-parent ID, civil status).
  *AI assistant:* knowledge answers on each statutory leave (eligibility/days/law); read tool for
  statutory balances + eligibility status; transactional action (via `ai-confirm-action`) to file
  statutory leave with required-document prompts; eligibility gating + non-convertible-type rules
  enforced in the action RPC (prompt rules are defense-in-depth). **VAWC / gynecological / maternity
  reasons are SPI — not persisted or echoed in the chat transcript (per Invariant 4);** route the
  reason to the secure leave record, not the conversation log.
- **Phase 14 — Attendance Pay Rules & Holiday Model.** Holiday types (regular vs special-non-working),
  per-employee rest-day config, premium computation (OT +25%, NSD +10%, rest day +30%, regular
  holiday 100%/200%, holiday+rest-day 260%, stacking), regional minimum-wage table + validation.
  Produces the time/premium inputs payroll consumes.
  *AI assistant:* read tool for "what premiums did I earn this period / why"; knowledge answers on
  premium rules + holiday classifications; HR action to set holiday type / employee rest-day.
- **Phase 15 — Payroll Engine Core.** Pay-period model, configurable statutory rate tables
  (SSS MSC floor/ceiling + EC, PhilHealth floor/ceiling, Pag-IBIG ceiling, BIR brackets),
  gross → statutory + voluntary deductions (loans, allowances) → taxable comp → withholding → net,
  payslip generation. Reconcile with / replace the external email payslip bridge. Depends 12/13/14.
  *AI assistant:* read tool to explain a payslip line-by-line (gross, each statutory deduction,
  taxable comp, withholding, net); knowledge answers on contribution rates **sourced from live
  rate config, not the prompt** (Invariant 3); HR action (fall back to `hr_admin`/`super_admin`
  until the `payroll_admin` role lands — see Phase 18) to trigger a payroll-run **preview/dry-run
  only** (no commit from chat — Invariant 2); **server-side masking of others' compensation in the
  read tool/RPC** (Invariant 1). **NOTE: salary-field masking enforcement must ship in this phase,
  not be deferred to Phase 18.**
- **Phase 16 — 13th Month + Government Compliance Reports.** 13th-month accrual (1/12 monthly) +
  computation + tax treatment (₱90k exempt); generation of SSS R3, PhilHealth RF1, Pag-IBIG MCRF,
  BIR 1601-C, 2316, alphalist in compliant formats. Depends 15.
  *AI assistant:* read tool for 13th-month accrual/estimate; knowledge answers on tax-exempt
  threshold (₱90k) + filing deadlines; HR action (fall back to `hr_admin`/`super_admin` until the
  `compliance` role lands — see Phase 18) to generate a named statutory report **as a preview/
  secure download — the report contains every employee's salary + gov-IDs, so it is NEVER rendered
  in the chat body** (Invariant 2).
- **Phase 17 — Offboarding, Final Pay & COE.** Resignation/termination workflow, clearance
  checklist (HR/finance/IT/facilities), final-pay computation (unused-leave conversion + prorated
  13th month + last salary), Certificate of Employment generation, records archival/retention.
  Depends 12/13/15/16.
  *AI assistant:* employee action to request a COE + check clearance status; read tool for final-pay
  breakdown; HR action to initiate/advance offboarding; knowledge answers on COE legal entitlement.
- **Phase 18 — RA 10173 Data Privacy Hardening (cross-cutting).** Consent records, data-subject
  rights workflows (access/correction/export/erasure with legal-retention exceptions), retention
  policy + secure-deletion jobs, breach register + 72h NPC notification process.
  **SEQUENCING (hard rule):** field-level masking of salary/gov-IDs/medical and the RBAC
  enforcement that backs it are NOT deferred wholesale to this phase — the masking + role gating
  for each sensitive field **must ship in the phase that introduces the field** (gov-IDs → Phase 12,
  salary → Phase 12/15, medical leave reasons → Phase 13), so no phase ships sensitive data behind
  prompt-only masking. Phase 18 then adds the *expanded RBAC roles* (`payroll_admin` / `finance` /
  `compliance` / `legal`) that Phases 15–16 referenced as fallbacks, the consent/data-subject-rights
  machinery, breach process, and a retroactive audit confirming every field is masked server-side.
  **The `ai_conversations` conversation store is explicitly in scope** for retention + export +
  erasure (it holds SPI the model echoed — salary, gov-IDs, leave reasons).
  *AI assistant:* employee action to file a data-subject request (access/export/erasure) **that
  includes their chatbot conversation data**; knowledge answers on RA 10173 rights; **retroactive
  hardening audit** of all existing chatbot tools/actions — confirm each honors server-side
  field-masking + the expanded roles, and that no tool returns a masked field for any role under any
  prompt (adversarial eval, per Invariant 5).

## Execution process (after plan approval — NOT during plan mode)

1. **Spawn Haiku writer agent** (`Agent`, `subagent_type: general-purpose`, `model: haiku`,
   `name: PhDocWriter`). Brief = this plan's Deliverable + Ground-truth + Roadmap-skeleton
   sections, plus instruction to read `docs/upgrade/HRMS_Philippines_Functionalities.md` and the named
   migrations (`supabase/migrations/`) for citation accuracy. Agent writes `docs/planning/ph-hrms-localization-roadmap.md`
   and returns a summary.
2. **Claude validates** the written doc against:
   - **Discussion fidelity:** full payroll in scope; all 4 areas present; gap-doc + brainstorm +
     roadmap all present; deferred modules listed.
   - **Codebase ground truth:** no hallucinated features; leave described as hours-based flat
     grant; payslips external/email; 4 roles; correct table/column names.
   - **Statutory accuracy:** rates/days/law citations match the source doc; flagged configurable.
   - **Structure:** all 6 required sections + 7 roadmap phases with acceptance criteria.
   - **Chatbot coverage + security (reject the doc if any fail):** every roadmap phase includes an
     explicit AI-assistant impact item; naming matches the real edge functions (`ai-chat`,
     `ai-confirm-action`) and files. AND: (a) masking/role gating is described as **server-side
     (tool handler / RPC / RLS), with system-prompt rules only as defense-in-depth** — reject any
     phase that presents a system-prompt rule as the access boundary (Invariant 1); (b) sensitive-
     field masking ships in the phase that introduces the field, not deferred to Phase 18
     (Invariant 1 sequencing); (c) write actions reuse `ai-confirm-action`, and payroll-run /
     statutory-report actions are preview-only + secure-download, never rendered in chat
     (Invariant 2); (d) statutory-rate answers read live config, not the prompt (Invariant 3);
     (e) `ai_conversations` is in Phase 18 privacy scope and SPI leave reasons are not persisted in
     transcript (Invariant 4); (f) each phase's acceptance criteria include a chatbot leakage/eval
     test (Invariant 5).
3. **Fail → return to same Haiku agent** via `SendMessage` (preserves context) with an itemized
   correction list. Re-validate. Repeat until pass.
4. **Pass → report** to user: doc path + one-line summary + any open questions Haiku surfaced.

## Verification

- Read the final `docs/planning/ph-hrms-localization-roadmap.md` end-to-end.
- Cross-check the gap matrix rows against the ground-truth facts above (spot-check table/column
  names against `supabase/migrations/`).
- Confirm statutory figures match `docs/upgrade/HRMS_Philippines_Functionalities.md`.
- Confirm roadmap phases are dependency-ordered and each has acceptance criteria.
- No code/schema changes in this effort — documentation only. (Implementation of Phases 12–18 is
  a separate, future effort gated on this doc's approval.)
