export interface LeaveBalance {
  entitled_hours: number
  used_hours: number
  pending_hours: number
  leave_types: { name: string } | null
}

export interface AttendanceLog {
  work_date: string
  clock_in_at: string | null
  clock_out_at: string | null
  status: string
}

export interface PayslipNotification {
  metadata: { email_subject?: string } | null
  created_at: string
}

export interface LeaveType {
  id: string
  name: string
  allows_half_day: boolean
  date_direction: string
  min_advance_days: number
  requires_credits: boolean
}

export interface PendingLeaveRequest {
  id: string
  start_date: string
  end_date: string
  status: string
  leave_types: { name: string } | null
}

export interface TeamPendingLeave {
  id: string
  start_date: string
  end_date: string
  leave_types: { name: string } | null
  users: { full_name: string; manager_id: string | null } | null
}

export interface MatchedChunk {
  id: string
  document_id: string
  content: string
  chunk_index: number
  similarity: number
  doc_title: string
  doc_label: string
}

export interface ProposedAction {
  action_type: string
  args: Record<string, unknown>
  idempotency_key: string
  summary: string
}

export interface AttendanceReportRow {
  work_date: string
  clock_in_at: string | null
  clock_out_at: string | null
  status: string
  user: {
    id: string
    full_name: string
    department: { name: string } | null
  } | null
}

export interface OnboardingProgressRow {
  is_complete: boolean
  completed_at: string | null
  onboarding_tasks: {
    id: string
    title: string
    category: string | null
    is_required: boolean
    order_index: number
  } | null
}

export interface EmployeeListItem {
  id: string
  full_name: string
  department?: { name: string } | null
}

export interface CalendarRow {
  holiday_date: string
  name: string
  event_type: string
  is_tentative: boolean
}

export interface ConversationMessage {
  role: 'user' | 'assistant'
  content: string
  created_at: string
}
