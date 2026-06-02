# Feature Catalog
> Maintained by docs-sync agent. Never edit manually during active phases.
> Every update marked: `> Updated: Phase [N] — [reason]`

> Stakeholder view of what this project does today.

## Authentication & Role-Based Access
Status: Active
Summary: Email/password login with 4-tier role hierarchy (employee, manager, hr_admin, super_admin). Session persists across refreshes, auto-refreshes tokens, guards re-validate live session.
Origin: Phase 1 — Foundation, Auth, Audit & App Shell

## Employee Directory
Status: Active
Summary: Searchable, filterable employee card grid with profile pages, avatar upload, and HR admin add/edit/deactivate flows.
Origin: Phase 2 — Employee Directory

## Leave Management
Status: Active
Summary: Employees apply for leave (type, date range, half-day); system calculates business hours excluding weekends and public holidays; managers/HR approve or reject with comment; employees view history and balances; HR admin configures leave types. Balance unit: hours (matching legacy system). Concurrency-safe approval prevents overdraw.
Origin: Phase 3 — Leave Management
