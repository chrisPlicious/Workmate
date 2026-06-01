# Phase 6 — Payslip Email Notification Bridge
> Location: .claude/commands/Phase6.md
> Invoke by typing: /Phase6

---

## Pre-flight Checks

1. Read `CLAUDE.md`
2. Read `docs/state/project-state.md`
3. Verify Phase 5 is marked Pass before proceeding
4. Read `docs/planning/plan.md` — Phase 6 definition
5. Read `docs/planning/mockup.html` — visual reference for any UI work
6. Confirm with human: "Ready to begin Phase 6 — Payslip Email Notification Bridge. Shall I proceed?"

---

## Scope

- Set up inbound email webhook with the company's email provider (SendGrid Inbound Parse, Gmail API, or Outlook webhook — confirm with IT which provider is used)
- Build Supabase Edge Function to receive webhook: verify provider HMAC, enforce sender allowlist + SPF/DKIM, parse sender/subject/html body; sanitise HTML; match to employee by email address; write payslip notification record with sanitised email content in metadata jsonb
- Raise an in-app realtime notification + Resend email to the employee on receipt
- Build in-app payslip email viewer screen — renders stored html_body from notification metadata in a sandboxed `<iframe>` (sandbox attribute, strict CSP, no network); shows sender, subject, date
- Notifications list: payslip notifications display with a distinct envelope+money icon and "View payslip" CTA
- Fallback: if email-to-employee match fails (unknown address), route to HR Admin notification for manual review

---

## Execution

Invoke the **orchestrator** agent. It will read Phase 6's metadata from `docs/planning/plan.md` (`Category:` + `Schema changes:`), apply the routing rules, and delegate to the appropriate downstream agents in order.

`.claude/agents/orchestrator.md`

The orchestrator records its routing decision (which agents ran, which were skipped, and why) at the top of `docs/handoffs/hand-off-phase6.md` so the audit trail is preserved.

To customise routing for this project, edit `.claude/agents/orchestrator.md` directly — no rebuild needed.
