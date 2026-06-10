import { supabase } from './supabase'
import type {
  LeaveType,
  LeaveRequest,
  LeaveRequestWithRelations,
  LeaveBalance,
  LeaveBalanceWithType,
  Holiday,
} from '@/types'

// ─── Leave Types ───────────────────────────────────────────────────────────

function throwPg(error: { message: string }): never {
  throw new Error(error.message)
}

export async function listLeaveTypes(activeOnly = true): Promise<LeaveType[]> {
  let q = supabase.from('leave_types').select('*').order('name')
  if (activeOnly) q = q.eq('is_active', true)
  const { data, error } = await q
  if (error) throwPg(error)
  return (data ?? []) as LeaveType[]
}

export async function createLeaveType(
  payload: Pick<LeaveType, 'name' | 'max_hours_per_year' | 'is_paid' | 'allows_half_day' | 'requires_attachment'>,
): Promise<LeaveType> {
  const { data, error } = await supabase.from('leave_types').insert(payload).select().single()
  if (error) throwPg(error)
  return data as LeaveType
}

export async function updateLeaveType(
  id: string,
  patch: Partial<Pick<LeaveType, 'name' | 'max_hours_per_year' | 'is_paid' | 'allows_half_day' | 'requires_attachment' | 'is_active'>>,
): Promise<LeaveType> {
  const { data, error } = await supabase.from('leave_types').update(patch).eq('id', id).select().single()
  if (error) throwPg(error)
  return data as LeaveType
}

// ─── Leave Balances ────────────────────────────────────────────────────────

export async function getMyBalances(year?: number): Promise<LeaveBalanceWithType[]> {
  const y = year ?? new Date().getFullYear()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')
  const { data, error } = await supabase
    .from('leave_balances')
    .select('*, leave_type:leave_types(id,name,is_paid)')
    .eq('user_id', user.id)
    .eq('year', y)
    .order('leave_type_id')
  if (error) throwPg(error)
  return (data ?? []) as LeaveBalanceWithType[]
}

export async function getUserBalances(userId: string, year?: number): Promise<LeaveBalanceWithType[]> {
  const y = year ?? new Date().getFullYear()
  const { data, error } = await supabase
    .from('leave_balances')
    .select('*, leave_type:leave_types(id,name,is_paid)')
    .eq('user_id', userId)
    .eq('year', y)
  if (error) throwPg(error)
  return (data ?? []) as LeaveBalanceWithType[]
}

export async function getAllBalancesForYear(year?: number): Promise<LeaveBalanceWithType[]> {
  const y = year ?? new Date().getFullYear()
  const { data, error } = await supabase
    .from('leave_balances')
    .select('*, leave_type:leave_types(id,name,is_paid)')
    .eq('year', y)
  if (error) throwPg(error)
  return (data ?? []) as LeaveBalanceWithType[]
}

export async function upsertLeaveBalance(
  userId: string,
  leaveTypeId: string,
  year: number,
  entitledHours: number,
): Promise<LeaveBalance> {
  const { data, error } = await supabase
    .from('leave_balances')
    .upsert(
      { user_id: userId, leave_type_id: leaveTypeId, year, entitled_hours: entitledHours },
      { onConflict: 'user_id,leave_type_id,year', ignoreDuplicates: false },
    )
    .select()
    .single()
  if (error) throwPg(error)
  return data as LeaveBalance
}

// ─── Leave Requests ────────────────────────────────────────────────────────

export interface SubmitLeavePayload {
  leave_type_id: string
  start_date: string
  end_date: string
  is_half_day: boolean
  reason: string | null
  attachment_url: string | null
}

export async function submitLeaveRequest(payload: SubmitLeavePayload): Promise<string> {
  const { data, error } = await supabase.rpc('submit_leave_request', {
    p_leave_type_id: payload.leave_type_id,
    p_start_date: payload.start_date,
    p_end_date: payload.end_date,
    p_is_half_day: payload.is_half_day,
    p_reason: payload.reason,
    p_attachment_url: payload.attachment_url,
  })
  if (error) throwPg(error)
  return data as string
}

export async function submitLeaveRequestForEmployee(
  targetUserId: string,
  payload: SubmitLeavePayload,
): Promise<string> {
  const { data, error } = await supabase.rpc('submit_leave_request_for_employee', {
    p_target_user_id: targetUserId,
    p_leave_type_id: payload.leave_type_id,
    p_start_date: payload.start_date,
    p_end_date: payload.end_date,
    p_is_half_day: payload.is_half_day,
    p_reason: payload.reason,
    p_attachment_url: payload.attachment_url,
  })
  if (error) throwPg(error)
  return data as string
}

export async function approveLeaveRequest(requestId: string, comment: string | null): Promise<void> {
  const { error } = await supabase.rpc('approve_leave_request', {
    p_request_id: requestId,
    p_comment: comment,
  })
  if (error) throwPg(error)
}

export async function rejectLeaveRequest(requestId: string, comment: string | null): Promise<void> {
  const { error } = await supabase.rpc('reject_leave_request', {
    p_request_id: requestId,
    p_comment: comment,
  })
  if (error) throwPg(error)
}

export async function cancelLeaveRequest(requestId: string): Promise<void> {
  const { error } = await supabase.rpc('cancel_leave_request', {
    p_request_id: requestId,
  })
  if (error) throwPg(error)
}

export async function getMyLeaveRequests(): Promise<LeaveRequestWithRelations[]> {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')
  const { data, error } = await supabase
    .from('leave_requests')
    .select('*, leave_type:leave_types(id,name,is_paid), reviewer:reviewed_by(id,full_name)')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
  if (error) throwPg(error)
  return (data ?? []) as LeaveRequestWithRelations[]
}

export async function getPendingApprovalsForReviewer(): Promise<LeaveRequestWithRelations[]> {
  const { data, error } = await supabase
    .from('leave_requests')
    .select(
      '*, leave_type:leave_types(id,name,is_paid), user:user_id(id,full_name,position,avatar_url,department:departments!department_id(id,name)), reviewer:reviewed_by(id,full_name)',
    )
    .eq('status', 'pending')
    .order('created_at', { ascending: true })
  if (error) throwPg(error)
  return (data ?? []) as LeaveRequestWithRelations[]
}

export async function getAllLeaveRequests(status?: LeaveRequest['status']): Promise<LeaveRequestWithRelations[]> {
  let q = supabase
    .from('leave_requests')
    .select(
      '*, leave_type:leave_types(id,name,is_paid), user:user_id(id,full_name,position,avatar_url,department:departments!department_id(id,name)), reviewer:reviewed_by(id,full_name)',
    )
    .order('created_at', { ascending: false })

  if (status) q = q.eq('status', status)
  const { data, error } = await q
  if (error) throwPg(error)
  return (data ?? []) as LeaveRequestWithRelations[]
}

// ─── Holidays ──────────────────────────────────────────────────────────────

export async function listHolidays(year?: number): Promise<Holiday[]> {
  const y = year ?? new Date().getFullYear()
  const { data, error } = await supabase
    .from('holidays')
    .select('*')
    .gte('holiday_date', `${y}-01-01`)
    .lte('holiday_date', `${y}-12-31`)
    .order('holiday_date')
  if (error) throwPg(error)
  return (data ?? []) as Holiday[]
}

// ─── Client-side hours calculation (mirrors DB function for preview) ────────

export function calculateLeaveHours(
  startDate: string,
  endDate: string,
  isHalfDay: boolean,
  holidays: string[],
): number {
  if (isHalfDay) return 4

  const holidaySet = new Set(holidays)
  let hours = 0
  const current = new Date(startDate + 'T00:00:00')
  const end = new Date(endDate + 'T00:00:00')

  while (current <= end) {
    const dow = current.getDay() // 0=Sun, 6=Sat
    if (dow !== 0 && dow !== 6) {
      // Use local date components to avoid UTC-shift in Asia/Manila (UTC+8)
      const y = current.getFullYear()
      const m = String(current.getMonth() + 1).padStart(2, '0')
      const d = String(current.getDate()).padStart(2, '0')
      const dateStr = `${y}-${m}-${d}`
      if (!holidaySet.has(dateStr)) {
        hours += 8
      }
    }
    current.setDate(current.getDate() + 1)
  }

  return hours
}
