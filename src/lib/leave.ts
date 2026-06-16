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
  start_time: string
  end_time: string
  reason: string | null
  attachment_url: string | null
}

export async function submitLeaveRequest(payload: SubmitLeavePayload): Promise<string> {
  const { data, error } = await supabase.rpc('submit_leave_request', {
    p_leave_type_id: payload.leave_type_id,
    p_start_date: payload.start_date,
    p_end_date: payload.end_date,
    p_start_time: payload.start_time,
    p_end_time: payload.end_time,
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
    p_start_time: payload.start_time,
    p_end_time: payload.end_time,
    p_reason: payload.reason,
    p_attachment_url: payload.attachment_url,
  })
  if (error) throwPg(error)
  return data as string
}

export async function endorseLeaveRequest(requestId: string): Promise<void> {
  const { error } = await supabase.rpc('endorse_leave_request', {
    p_request_id: requestId,
  })
  if (error) throwPg(error)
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

const LEAVE_REQUEST_RELATIONS = '*, leave_type:leave_types(id,name,is_paid), reviewer:reviewed_by(id,full_name), checker1:checker1_by(id,full_name), checker2:checker2_by(id,full_name)'
const LEAVE_REQUEST_RELATIONS_WITH_USER = '*, leave_type:leave_types(id,name,is_paid), user:user_id(id,full_name,position,avatar_url,department:departments!department_id(id,name)), reviewer:reviewed_by(id,full_name), checker1:checker1_by(id,full_name), checker2:checker2_by(id,full_name)'

export async function getMyLeaveRequests(): Promise<LeaveRequestWithRelations[]> {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')
  const { data, error } = await supabase
    .from('leave_requests')
    .select(LEAVE_REQUEST_RELATIONS)
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
  if (error) throwPg(error)
  return (data ?? []) as LeaveRequestWithRelations[]
}

export async function getPendingApprovalsForReviewer(): Promise<LeaveRequestWithRelations[]> {
  const { data, error } = await supabase.rpc('get_pending_approvals')
  if (error) throwPg(error)
  // RPC returns raw rows; fetch relations via a follow-up select scoped to the returned IDs
  const ids: string[] = ((data ?? []) as { id: string }[]).map((r) => r.id)
  if (ids.length === 0) return []
  const { data: rows, error: err2 } = await supabase
    .from('leave_requests')
    .select(LEAVE_REQUEST_RELATIONS_WITH_USER)
    .in('id', ids)
    .order('created_at', { ascending: true })
  if (err2) throwPg(err2)
  return (rows ?? []) as LeaveRequestWithRelations[]
}

export async function getAllLeaveRequests(status?: LeaveRequest['status']): Promise<LeaveRequestWithRelations[]> {
  let q = supabase
    .from('leave_requests')
    .select(LEAVE_REQUEST_RELATIONS_WITH_USER)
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
    .from('calendar')
    .select('*')
    .gte('holiday_date', `${y}-01-01`)
    .lte('holiday_date', `${y}-12-31`)
    // Only legal/special holidays are non-working; paydays and corporate events are working days
    .in('event_type', ['legal_holiday', 'special_holiday'])
    .order('holiday_date')
  if (error) throwPg(error)
  return (data ?? []) as Holiday[]
}

// ─── Client-side hours calculation (mirrors DB function for preview) ────────

/**
 * Calculate leave hours based on a time window, mirroring calculate_leave_hours DB function.
 *
 * Per-day hours = (end_time − start_time) minus overlap with lunch 12:00–13:00, clamped [0,8].
 * Weekends (Sat/Sun) and holidays are skipped.
 *
 * Examples:
 *   08:00–17:00 → 9h raw − 1h lunch = 8h (clamped)
 *   08:00–12:00 → 4h raw − 0h lunch = 4h
 *   13:00–17:00 → 4h raw − 0h lunch = 4h
 *   08:00–14:00 → 6h raw − 1h lunch = 5h
 */
export function calculateLeaveHours(
  startDate: string,
  endDate: string,
  startTime: string,
  endTime: string,
  holidays: string[],
): number {
  // Parse HH:MM into fractional hours
  const toHours = (hhmm: string): number => {
    const [h, m] = hhmm.split(':').map(Number)
    return h + m / 60
  }

  const startH = toHours(startTime)
  const endH = toHours(endTime)

  if (endH <= startH) return 0

  const rawHours = endH - startH

  // Lunch window: 12:00–13:00 (in fractional hours: 12–13)
  const lunchStart = 12
  const lunchEnd = 13
  const lunchOverlap = Math.max(0, Math.min(endH, lunchEnd) - Math.max(startH, lunchStart))
  const perDay = Math.min(8, Math.max(0, rawHours - lunchOverlap))

  if (perDay <= 0) return 0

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
        hours += perDay
      }
    }
    current.setDate(current.getDate() + 1)
  }

  return hours
}

/**
 * Returns {min?, max?} date bounds for a date input based on leave type date_direction.
 * 'past'              → max = today (no future dates)
 * 'future', advance=0 → min = today
 * 'future', advance=N → min = today + N days (e.g. Vacation Leave requires 3 days advance)
 * 'any'               → no restriction
 */
export function dateBoundsFor(
  direction: 'past' | 'future' | 'any',
  minAdvanceDays = 0,
): { min?: string; max?: string } {
  const today = new Date()
  const todayStr = today.toISOString().slice(0, 10)
  if (direction === 'past') return { max: todayStr }
  if (direction === 'future') {
    if (minAdvanceDays > 0) {
      const min = new Date(today)
      min.setDate(min.getDate() + minAdvanceDays)
      return { min: min.toISOString().slice(0, 10) }
    }
    return { min: todayStr }
  }
  return {}
}
