export type LeaveStatus =
  | 'draft'
  | 'pending_checker1'
  | 'pending_checker2'
  | 'pending_approver'
  | 'approved'
  | 'rejected'
  | 'cancelled'

export interface LeaveType {
  id: string
  name: string
  max_hours_per_year: number
  is_paid: boolean
  allows_half_day: boolean
  requires_attachment: boolean
  is_active: boolean
  date_direction: 'past' | 'future' | 'any'
  min_advance_days: number
  requires_credits: boolean
  created_at: string
  updated_at: string
}

export interface LeaveRequest {
  id: string
  user_id: string
  leave_type_id: string
  start_date: string
  end_date: string
  hours_requested: number
  is_half_day: boolean
  start_time: string | null
  end_time: string | null
  reason: string | null
  attachment_url: string | null
  status: LeaveStatus
  // Checker 1 (HR)
  checker1_by: string | null
  checker1_at: string | null
  checker1_comment: string | null
  // Checker 2 (direct manager)
  checker2_by: string | null
  checker2_at: string | null
  checker2_comment: string | null
  // Final approver (CEO)
  reviewer_comment: string | null
  reviewed_by: string | null
  reviewed_at: string | null
  created_at: string
  updated_at: string
}

export interface LeaveRequestWithRelations extends LeaveRequest {
  leave_type: { id: string; name: string; is_paid: boolean } | null
  user: {
    id: string
    full_name: string
    position: string | null
    avatar_url: string | null
    department: { id: string; name: string } | null
  } | null
  reviewer: { id: string; full_name: string } | null
  checker1: { id: string; full_name: string } | null
  checker2: { id: string; full_name: string } | null
}

export interface LeaveBalance {
  id: string
  user_id: string
  leave_type_id: string
  year: number
  entitled_hours: number
  used_hours: number
  pending_hours: number
}

export interface LeaveBalanceWithType extends LeaveBalance {
  leave_type: { id: string; name: string; is_paid: boolean } | null
}

export interface Holiday {
  id: string
  holiday_date: string
  name: string
  is_recurring: boolean
}

export const STATUS_LABELS: Record<LeaveStatus, string> = {
  draft: 'Draft',
  pending_checker1: 'Awaiting HR',
  pending_checker2: 'Awaiting Manager',
  pending_approver: 'Awaiting CEO',
  approved: 'Approved',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
}

export const STATUS_COLORS: Record<LeaveStatus, string> = {
  draft: 'bg-gray-50 text-gray-500 border-gray-200',
  pending_checker1: 'bg-amber-50 text-amber-700 border-amber-200',
  pending_checker2: 'bg-amber-50 text-amber-700 border-amber-200',
  pending_approver: 'bg-amber-50 text-amber-700 border-amber-200',
  approved: 'bg-green-50 text-green-700 border-green-200',
  rejected: 'bg-red-50 text-red-700 border-red-200',
  cancelled: 'bg-gray-50 text-gray-500 border-gray-200',
}
