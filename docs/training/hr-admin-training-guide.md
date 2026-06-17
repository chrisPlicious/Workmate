# Workmate — HR Admin Training Guide

> Audience: HR Administrators and Super Admins  
> Last updated: 2026-06-09

---

## 1. Signing In

1. Open the Workmate URL in your browser (Chrome, Firefox, or Safari recommended).
2. Enter your **email** and **password**, then click **Sign In**.
3. You are redirected to the **HR Admin Dashboard** automatically.
4. To sign out: click your avatar (top-right) → **Sign out**.

> **Session tip:** Your session persists across page refreshes. Close the browser tab to end an unsaved session; the token expires after 1 hour of inactivity.

---

## 2. Employee Directory

**Path:** Sidebar → Directory

### 2.1 Browse & Search
- Search employees by name using the search bar.
- Filter by department using the dropdown.
- Click any employee row to view their full profile.

### 2.2 Add a New Employee (Single)
1. Sidebar → **Directory** → **+ Add Employee** button (or navigate to `/hr-admin/employees/new`).
2. Fill in **Full Name**, **Email**, **Role**, **Department**, **Position**, and optionally phone/hire date/birthday.
3. Click **Save**. An invite email is sent to the employee's email address.

### 2.3 Add Multiple Employees (Bulk Import)
1. Sidebar → **Bulk Import**.
2. Click **Download template** to get the CSV format.
3. Fill in the CSV — required columns: `full_name`, `email`. All others are optional.
4. Upload the file (drag & drop or click to browse).
5. Review the **preview table** — rows with validation errors are highlighted in red.
6. Click **Import N valid rows** to send invites. Watch per-row status icons.
7. Download or correct any failed rows and re-import as needed.

**CSV column reference:**

| Column | Required | Notes |
|---|---|---|
| `full_name` | Yes | Full name |
| `email` | Yes | Invite sent here |
| `role` | No | `employee` (default), `manager`, `hr_admin`, `super_admin` |
| `department_id` | No | UUID from Departments screen |
| `position` | No | Job title |
| `phone` | No | |
| `hire_date` | No | YYYY-MM-DD |
| `birthday` | No | YYYY-MM-DD |

### 2.4 Edit / Deactivate an Employee
- Open employee profile → **Edit** button.
- To deactivate: **Edit** → **Deactivate Employee** (soft-delete — history preserved).

---

## 3. Leave Management

### 3.1 Configure Leave Types
**Path:** Sidebar → **Leave Types**
- Create leave types (name, max days/year, paid/unpaid, allows half-day).
- Edit or deactivate existing types.

### 3.2 Approve / Reject Leave Requests
**Path:** Sidebar → **Leave Approvals**
- Review pending requests; click **Approve** or **Reject** with an optional comment.
- Approving decrements the employee's leave balance immediately.

### 3.3 Leave Report
**Path:** Sidebar → **Leave Report**
- Filter by department and date range.
- Click **Export CSV** to download the filtered report.

---

## 4. Attendance

### 4.1 Attendance Report
**Path:** Sidebar → **Attendance Report**
- Filter by employee or date range.
- Export CSV for payroll reconciliation.

### 4.2 Company Settings
Managed in Supabase dashboard → **Table Editor** → `company_settings`:
- `attendance_cutoff_time` — clock-ins after this time flagged Late.
- `gps_required` — require geolocation on clock-in (deterrent, not enforcement).
- `timezone` — all "today" calculations use this timezone.

---

## 5. Announcements

**Path:** Sidebar → **Announcements**
- Create company-wide or role-targeted announcements.
- All targeted employees receive an in-app notification and email.

---

## 6. Onboarding

### 6.1 Manage Tasks
**Path:** Sidebar → **Onboarding Mgmt**
- Create task templates (title, description, order, required flag).
- Tasks are automatically assigned to all employees — existing and new.

### 6.2 Monitor Completion
- Each employee row shows a completion percentage.
- Click an employee to see their individual task checklist.

---

## 7. Knowledge Base (AI Assistant Documents)

**Path:** Sidebar → **Knowledge Base**

The AI assistant answers policy and onboarding questions using documents you upload here.

### 7.1 Upload a Document
1. Click **Upload Document**.
2. Select PDF, Word, or plain text file (max 50 MB).
3. Assign a label: `policy`, `onboarding`, `handbook`, or `benefits`.
4. Save — the document is stored and listed as **Not embedded**.

### 7.2 Embed a Document
Embedding converts the document into searchable vector chunks that the AI uses.

1. Find the document in the list.
2. Click the **Embed** button (lightning icon).
3. Wait for the process to complete — the badge shows **N chunks**.
4. The document is now searchable by the AI assistant.

> **Re-embedding:** If you update a document, delete it and re-upload, then embed again. The AI always uses the most recently embedded version.

### 7.3 Activate / Deactivate
- Toggle the **Active** switch to exclude a document from AI search without deleting it.

---

## 8. AI Assistant

**Path:** Sidebar → **AI Assistant** (or the floating chat widget on any page)

### 8.1 What the AI can answer
- Leave balances, leave history, leave policy questions
- Attendance and payslip history
- Onboarding task questions
- Company policy from uploaded knowledge base documents

### 8.2 What the AI can do
- File a leave request on behalf of an employee (with confirmation)
- Clock in / clock out on behalf of an employee (with confirmation)
- Approve or reject leave requests (manager role required; with confirmation)

**Every transactional action requires an explicit Confirm before execution.** The AI will never act without your confirmation.

### 8.3 Rate limits
Each user can send up to **50 messages per day**. The remaining count is shown after each reply.

---

## 9. Audit Logs

**Path:** Super Admin only → Sidebar → **Audit Logs** (or `/super-admin/dashboard`)

- Every sensitive action (role change, leave approve/reject, profile edit, AI-executed action) is recorded.
- Filter by actor, action type, or date range.

---

## 10. Production Operations Checklist

For the system administrator setting up the production environment:

| Task | Where |
|---|---|
| Set `PAYSLIP_WEBHOOK_SECRET` | Supabase → Edge Functions → receive-payslip-email → Secrets |
| Set `RESEND_API_KEY` + `RESEND_FROM_EMAIL` | Supabase → Edge Functions → Secrets |
| Set `ANTHROPIC_API_KEY` | Supabase → Edge Functions → Secrets (Phase 9+) |
| Configure SendGrid Inbound Parse | SendGrid → Settings → Inbound Parse; webhook URL: `https://<project>.supabase.co/functions/v1/receive-payslip-email?secret=<SECRET>` |
| Populate `payslip_sender_allowlist` | Supabase → Table Editor → `company_settings` |
| Enable daily database backups | Supabase → Project Settings → Database → Backups |
| Configure connection pooling | Supabase → Project Settings → Database → Connection pooling (Supavisor) |
| Tune pgvector index | Run: `CREATE INDEX CONCURRENTLY ON knowledge_chunks USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);` |
| Set `ai_rate_limit_per_user_per_day` | Supabase → Table Editor → `company_settings` |
| Verify PWA install on Android/iOS/desktop | Open site → browser install prompt |

---

## 11. Getting Help

- **Technical issues:** Contact your system administrator or open a ticket in your internal helpdesk.
- **Data corrections:** Super Admin can edit records directly in Supabase Table Editor for emergency fixes.
- **AI responses incorrect:** Upload an updated policy document to the Knowledge Base and re-embed it. The AI uses the most recent embedded content.
