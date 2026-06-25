import Anthropic from 'https://esm.sh/@anthropic-ai/sdk@0.32.1'

export const TOOLS: Anthropic.Tool[] = [
  {
    name: 'submit_leave_request',
    description: 'Submit a leave request. Call ONLY when you have leave_type_id, start_date, end_date, start_time, end_time, and the user has confirmed intent.',
    input_schema: {
      type: 'object',
      properties: {
        leave_type_id: { type: 'string', description: 'UUID from the available leave types list in hr_context' },
        leave_type_name: { type: 'string', description: 'Human-readable name for display, e.g. Vacation Leave' },
        start_date: { type: 'string', description: 'Start date YYYY-MM-DD' },
        end_date: { type: 'string', description: 'End date YYYY-MM-DD' },
        start_time: { type: 'string', description: 'Start time HH:MM 24-hour format, e.g. "08:00"' },
        end_time: { type: 'string', description: 'End time HH:MM 24-hour format, e.g. "17:00". Must be after start_time.' },
        reason: { type: 'string', description: 'Reason for leave (optional)' },
      },
      required: ['leave_type_id', 'leave_type_name', 'start_date', 'end_date', 'start_time', 'end_time'],
    },
  },
  {
    name: 'endorse_leave_request',
    description: 'Endorse an existing DRAFT leave request to HR (Checker 1) for approval. Use this when the user wants to submit, send, or endorse an existing draft — NOT submit_leave_request. Call ONLY when user confirms.',
    input_schema: {
      type: 'object',
      properties: {
        leave_request_id: { type: 'string', description: 'UUID of the draft leave request from the active leave requests in hr_context' },
        leave_summary: { type: 'string', description: 'Human-readable summary, e.g. "Vacation Leave Jun 16"' },
      },
      required: ['leave_request_id', 'leave_summary'],
    },
  },
  {
    name: 'cancel_leave_request',
    description: 'Withdraw/cancel a draft leave request. Call ONLY when user confirms which request to cancel. Only works on Draft status requests.',
    input_schema: {
      type: 'object',
      properties: {
        leave_request_id: { type: 'string', description: 'UUID from the active leave requests in hr_context — must be Draft status' },
        leave_summary: { type: 'string', description: 'Human-readable summary, e.g. "Annual Leave Jun 10–12"' },
      },
      required: ['leave_request_id', 'leave_summary'],
    },
  },
  {
    name: 'clock_in',
    description: 'Record clock-in. Call ONLY when user explicitly confirms they want to clock in now.',
    input_schema: { type: 'object', properties: {}, required: [] },
  },
  {
    name: 'clock_out',
    description: 'Record clock-out. Call ONLY when user explicitly confirms they want to clock out now.',
    input_schema: { type: 'object', properties: {}, required: [] },
  },
  {
    name: 'approve_leave',
    description: 'Approve a team member leave request. Managers/HR only. Call ONLY when manager confirms approval.',
    input_schema: {
      type: 'object',
      properties: {
        leave_request_id: { type: 'string', description: 'UUID from the team pending leave list in hr_context' },
        employee_name: { type: 'string', description: 'Employee full name for display' },
        leave_summary: { type: 'string', description: 'Summary, e.g. "Annual Leave Jun 10–12"' },
        comment: { type: 'string', description: 'Optional approval comment' },
      },
      required: ['leave_request_id', 'employee_name', 'leave_summary'],
    },
  },
  {
    name: 'reject_leave',
    description: 'Reject a team member leave request. Managers/HR only. Call ONLY when manager confirms rejection with a reason.',
    input_schema: {
      type: 'object',
      properties: {
        leave_request_id: { type: 'string', description: 'UUID from the team pending leave list in hr_context' },
        employee_name: { type: 'string', description: 'Employee full name for display' },
        leave_summary: { type: 'string', description: 'Summary, e.g. "Annual Leave Jun 10–12"' },
        comment: { type: 'string', description: 'Reason for rejection (required)' },
      },
      required: ['leave_request_id', 'employee_name', 'leave_summary', 'comment'],
    },
  },
  {
    name: 'submit_leave_request_for_employee',
    description: 'File a leave request on behalf of an employee. HR Admin / Super Admin only. Call ONLY when you have target_employee_id, leave_type_id, start_date, end_date, start_time, end_time, AND the HR admin has confirmed intent.',
    input_schema: {
      type: 'object',
      properties: {
        target_employee_id: { type: 'string', description: 'UUID of the employee from the employees list in hr_context' },
        target_employee_name: { type: 'string', description: 'Employee full name for display' },
        leave_type_id: { type: 'string', description: 'UUID from the available leave types list in hr_context' },
        leave_type_name: { type: 'string', description: 'Human-readable leave type name' },
        start_date: { type: 'string', description: 'Start date YYYY-MM-DD' },
        end_date: { type: 'string', description: 'End date YYYY-MM-DD' },
        start_time: { type: 'string', description: 'Start time HH:MM 24-hour format, e.g. "08:00"' },
        end_time: { type: 'string', description: 'End time HH:MM 24-hour format, e.g. "17:00". Must be after start_time.' },
        reason: { type: 'string', description: 'Reason for leave (optional)' },
      },
      required: ['target_employee_id', 'target_employee_name', 'leave_type_id', 'leave_type_name', 'start_date', 'end_date', 'start_time', 'end_time'],
    },
  },
  {
    name: 'allocate_leave_credits',
    description: 'Set or update the entitled leave hours for an employee for a specific leave type and year. HR Admin / Super Admin only. Call ONLY when you have target_employee_id, leave_type_id, year, entitled_hours, AND the HR admin has confirmed intent.',
    input_schema: {
      type: 'object',
      properties: {
        target_employee_id: { type: 'string', description: 'UUID of the employee from the employees list in hr_context' },
        target_employee_name: { type: 'string', description: 'Employee full name for display' },
        leave_type_id: { type: 'string', description: 'UUID from the available leave types list in hr_context' },
        leave_type_name: { type: 'string', description: 'Human-readable leave type name' },
        year: { type: 'number', description: 'Year for the credit allocation (e.g. 2026)' },
        entitled_hours: { type: 'number', description: 'Total entitled hours to set (e.g. 80 for 10 days)' },
      },
      required: ['target_employee_id', 'target_employee_name', 'leave_type_id', 'leave_type_name', 'year', 'entitled_hours'],
    },
  },
  {
    name: 'get_my_onboarding_progress',
    description: 'Get the current user\'s onboarding task list and completion status. Call immediately when user asks about their onboarding progress — no confirmation needed.',
    input_schema: { type: 'object', properties: {}, required: [] },
  },
  {
    name: 'get_employee_onboarding_progress',
    description: 'Get a specific employee\'s onboarding progress. Managers and HR admins only. Use employee_id from the employees list in hr_context.',
    input_schema: {
      type: 'object',
      properties: {
        employee_id: { type: 'string', description: 'UUID of the employee from the employees list in hr_context' },
        employee_name: { type: 'string', description: 'Employee full name for display' },
      },
      required: ['employee_id', 'employee_name'],
    },
  },
  {
    name: 'get_all_onboarding_progress',
    description: 'Get onboarding completion overview for all employees. HR Admin and Super Admin only.',
    input_schema: { type: 'object', properties: {}, required: [] },
  },
  {
    name: 'get_attendance_report',
    description: 'Fetch an attendance report for a date range. Call ONLY after asking: (1) which employees to include, and (2) the date range or specific date. Role scope enforced server-side: Employee = self; Manager = direct reports; HR Admin = all.',
    input_schema: {
      type: 'object',
      properties: {
        employee_ids: {
          type: 'array',
          items: { type: 'string' },
          description: 'Array of employee UUIDs. Omit or empty = all within role scope.',
        },
        start_date: { type: 'string', description: 'Start date YYYY-MM-DD' },
        end_date: { type: 'string', description: 'End date YYYY-MM-DD (same as start_date for single day)' },
        scope_label: { type: 'string', description: 'Human-readable scope, e.g. "All Employees", "AADX Team", "Juan dela Cruz"' },
      },
      required: ['start_date', 'end_date', 'scope_label'],
    },
  },
  {
    name: 'bulk_allocate_leave_credits',
    description: 'Set or update entitled leave hours for multiple employees at once for a specific leave type and year. HR Admin / Super Admin only. Use when HR wants to allocate the same credit amount to a group of employees in one action. Call ONLY when you have all employee_ids, leave_type_id, year, entitled_hours, AND the HR admin has confirmed intent.',
    input_schema: {
      type: 'object',
      properties: {
        employee_ids: {
          type: 'array',
          items: { type: 'string' },
          description: 'Array of employee UUIDs from the employees list in hr_context',
        },
        employee_names: {
          type: 'array',
          items: { type: 'string' },
          description: 'Array of employee full names in the same order as employee_ids, for display',
        },
        leave_type_id: { type: 'string', description: 'UUID from the available leave types list in hr_context' },
        leave_type_name: { type: 'string', description: 'Human-readable leave type name' },
        year: { type: 'number', description: 'Year for the credit allocation (e.g. 2026)' },
        entitled_hours: { type: 'number', description: 'Total entitled hours to set for each employee (e.g. 80 for 10 days)' },
      },
      required: ['employee_ids', 'employee_names', 'leave_type_id', 'leave_type_name', 'year', 'entitled_hours'],
    },
  },
  {
    name: 'get_employees_without_leave_credits',
    description: 'List active employees who have no leave credits (entitled_hours = 0 or missing) for a given year and optional leave type. HR Admin / Super Admin only. Call ONLY when HR explicitly asks to see or list employees missing credits — not for general questions about leave types or policy. If HR scopes the request to a department (e.g. "for HRC employees"), pass department_name to filter server-side — do not rely on filtering the result yourself.',
    input_schema: {
      type: 'object',
      properties: {
        year: { type: 'number', description: 'Year to check (defaults to current year)' },
        leave_type_id: { type: 'string', description: 'Optional: UUID of a specific leave type to filter by (from leave types list in hr_context)' },
        leave_type_name: { type: 'string', description: 'Human-readable leave type name for display' },
        department_name: { type: 'string', description: 'Optional: exact department name from the employees list in hr_context to restrict results to that department only' },
      },
      required: [],
    },
  },
]

export const READ_ONLY_TOOLS = new Set(['get_my_onboarding_progress', 'get_employee_onboarding_progress', 'get_all_onboarding_progress', 'get_attendance_report', 'get_employees_without_leave_credits'])
