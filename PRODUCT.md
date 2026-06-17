# Product

## Register

product

## Users

**Employees** — frontline and office staff completing daily HR self-service: clocking in/out, filing leave requests, tracking onboarding tasks, querying the AI assistant. Mobile-first context; often on the go or between tasks.

**HR Admins** — power users running the platform all day: managing employee records, processing leave approvals, pulling attendance and leave reports, administering onboarding, uploading knowledge documents. Desktop-primary; efficiency is critical.

**Managers** — team leads reviewing attendance and approving leave for their direct reports. Occasional use; need clear summaries, not full admin depth.

**Super Admins** — system owners configuring company settings, roles, and integrations. Rare, high-stakes actions; need clarity and confirmation, not speed.

Context: Philippine companies, SME to mid-enterprise scale. HR data is sensitive; users carry trust expectations into every interaction.

## Product Purpose

Workmate is a complete HR management platform that eliminates paper-based HR workflows for Philippine companies. It covers attendance tracking, leave management, employee directory, onboarding, payslips, and an AI assistant that can both answer HR questions and execute transactions (submit leave, clock in) on behalf of employees.

Success looks like: employees handle every HR task without emailing HR directly, admins have real-time visibility into their workforce, and nothing requires a printed form.

## Brand Personality

Trustworthy, efficient, modern.

Voice is confident and direct — not casual, not stiff. Like a competent colleague, not a government portal or a startup chatbot. Labels are plain; errors explain what happened and what to do next; confirmations are brief.

## Anti-references

- **Workday / SAP SuccessFactors** — legacy enterprise HR: dense information architecture, visual noise, overwhelming navigation, everything three clicks deep.
- **Generic SaaS (Notion / Linear aesthetic)** — minimal gray startup look with overuse of muted neutrals and hairline typography. Too casual for an HR context where people's payroll and attendance records live.
- **Cheerful consumer apps (Slack / Duolingo)** — playful color use, emoji-heavy, gamification energy. Wrong register for a tool employees are required to use at work.

## Design Principles

1. **Data is the hero** — chrome (borders, shadows, decorations) supports information; it never competes with it. If removing an element makes the data easier to read, remove it.
2. **Earned trust** — every destructive or irreversible action requires visible confirmation. HR data is sensitive; the UI should feel safe, not clever.
3. **Role-aware focus** — each role sees the depth they need. Employee views are simplified and task-focused. Admin views expose full power without burying it.
4. **Efficiency over delight** — HR admins process dozens of actions per session. Interaction cost (clicks, scrolls, modal chains) is a real performance metric. Speed wins over animation.
5. **Modern without trend-chasing** — contemporary visual language that will read as professional in three years, not dated. Restraint on effects; invest in spacing, type hierarchy, and color logic instead.

## Accessibility & Inclusion

WCAG 2.1 AA target. Requirements:
- Body text ≥ 4.5:1 contrast against background; large text ≥ 3:1
- All interactive elements keyboard-accessible with visible focus states
- Screen reader support: semantic HTML, ARIA labels on icon-only controls
- Reduced-motion alternative for all animations
- Color never the sole carrier of status information (always paired with label or icon)
