export type LeaveStatus = 'pending' | 'approved' | 'rejected' | 'cancelled'

export interface LeaveType {
  id: string
  name: string
  max_hours_per_year: number
  is_paid: boolean
  allows_half_day: boolean
  requires_attachment: boolean
  is_active: boolean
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
  reason: string | null
  attachment_url: string | null
  status: LeaveStatus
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
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
}

export const STATUS_COLORS: Record<LeaveStatus, string> = {
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  approved: 'bg-green-50 text-green-700 border-green-200',
  rejected: 'bg-red-50 text-red-700 border-red-200',
  cancelled: 'bg-gray-50 text-gray-500 border-gray-200',
}
