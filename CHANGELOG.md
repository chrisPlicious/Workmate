# Changelog

## [Phase 3 — Leave Management] — 2026-06-02

### Added
- Leave application form with leave type dropdown, date range, half-day toggle, hours preview, and balance sidebar
- Leave history screen with balance cards (entitled/used/pending/remaining) and request status table with cancel
- Leave approvals queue for managers/HR — review modal with approve/reject + comment
- HR admin leave type configuration — create, edit, activate/deactivate leave types
- `leave_types`, `leave_requests`, `leave_balances`, `holidays` tables with full RLS
- Atomic RPC functions for submit/approve/reject/cancel with row-lock concurrency safety

### Changed
- Leave balance unit is **hours** (not days) — matches company legacy system (Emergency: 22h, Sick: 36h, Vacation: 73h)
- Sidebar "Leave" nav link wired to `/leave` (was placeholder pointing to dashboard)
- Employee dashboard "Apply leave" quick-action card navigates to `/leave/apply`

## [Phase 2 — Employee Directory] — 2026-06-02

### Added
- Employee directory with card grid, search, department filter, sort, pagination
- Individual profile pages with bento grid layout
- Avatar upload via Supabase Storage
- HR Admin add/edit/deactivate employee, department create/edit with manager assignment
- admin-invite-user Edge Function for employee invitation via email

### Changed
- "Message" button on directory cards omitted (deferred to Phase 5 — would mislead users)

## [Phase 1 — Foundation, Auth, Audit & App Shell] — 2026-06-01

### Added
- Vite + React + TypeScript + Tailwind SPA
- Supabase Auth (email/password), role-based route guards
- Responsive app shell: 200px sidebar (desktop), bottom nav (mobile)
- PWA via vite-plugin-pwa — manifest, service worker, update/skip-waiting flow
- audit_logs table + write_audit helper (append-only)
- company_settings singleton seeded with Asia/Manila timezone
- CI: lint + test on every push
