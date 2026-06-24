import { supabase } from './supabase'

function throwPg(error: { message: string }): never {
  throw new Error(error.message)
}

// ─── HR Admin metrics (via Edge Function) ─────────────────────────────────────

export interface HrDashboardMetrics {
  headcount: number
  on_leave_today: number
  pending_approvals: number
  attendance_rate: number
  onboarding_completion_rate: number
}

export async function getHrDashboardMetrics(): Promise<HrDashboardMetrics> {
  const { data, error } = await supabase.functions.invoke('get-dashboard-metrics')
  if (error) throw new Error(data?.error ?? error.message)
  if (data?.error) throw new Error(data.error)
  return data.data as HrDashboardMetrics
}

// ─── Team leave calendar (manager) ────────────────────────────────────────────

export interface TeamLeaveEntry {
  id: string
  user_id: string
  full_name: string
  leave_type: string
  start_date: string
  end_date: string
  days_count: number
}

export async function getTeamLeaveCalendar(
  startDate: string,
  endDate: string,
): Promise<TeamLeaveEntry[]> {
  const { data, error } = await supabase
    .from('leave_requests')
    .select(
      'id, user_id, start_date, end_date, is_half_day, leave_type:leave_types(name), user:user_id(full_name)',
    )
    .eq('status', 'approved')
    .lte('start_date', endDate)
    .gte('end_date', startDate)
    .order('start_date', { ascending: true })
  if (error) throwPg(error)

  type LeaveCalendarRow = {
    id: string
    user_id: string
    start_date: string
    end_date: string
    is_half_day: boolean
    leave_type: { name: string } | null
    user: { full_name: string } | null
  }

  return (data as unknown as LeaveCalendarRow[]).map((r) => ({
    id: r.id,
    user_id: r.user_id,
    full_name: r.user?.full_name ?? '',
    leave_type: r.leave_type?.name ?? '',
    start_date: r.start_date,
    end_date: r.end_date,
    days_count: r.is_half_day
      ? 0.5
      : (new Date(r.end_date).getTime() - new Date(r.start_date).getTime()) / 86400000 + 1,
  }))
}

// ─── Leave report (hr_admin) ───────────────────────────────────────────────────

export interface LeaveReportRow {
  id: string
  full_name: string
  department: string
  leave_type: string
  start_date: string
  end_date: string
  days_count: number
  status: string
  reason: string | null
}

export async function getLeaveReport(params: {
  departmentId?: string
  startDate: string
  endDate: string
  status?: string
}): Promise<LeaveReportRow[]> {
  let userIds: string[] | undefined

  if (params.departmentId) {
    const { data: deptUsers, error: deptErr } = await supabase
      .from('users')
      .select('id')
      .eq('department_id', params.departmentId)
      .eq('is_active', true)
    if (deptErr) throwPg(deptErr)
    userIds = (deptUsers as { id: string }[] ?? []).map((u) => u.id)
    if (userIds.length === 0) return []
  }

  let q = supabase
    .from('leave_requests')
    .select(
      'id, start_date, end_date, is_half_day, status, reason, leave_type:leave_types(name), user:user_id(full_name, department:departments!department_id(name))',
    )
    .gte('start_date', params.startDate)
    .lte('start_date', params.endDate)
    .order('start_date', { ascending: false })

  if (params.status && params.status !== 'all') {
    q = q.eq('status', params.status as string)
  }
  if (userIds) {
    q = q.in('user_id', userIds)
  }

  const { data, error } = await q
  if (error) throwPg(error)

  type LeaveReportRawRow = {
    id: string
    start_date: string
    end_date: string
    is_half_day: boolean
    status: string
    reason: string | null
    leave_type: { name: string } | null
    user: { full_name: string; department: { name: string } | null } | null
  }

  return (data as unknown as LeaveReportRawRow[]).map((r) => ({
    id: r.id,
    full_name: r.user?.full_name ?? '',
    department: r.user?.department?.name ?? '',
    leave_type: r.leave_type?.name ?? '',
    start_date: r.start_date,
    end_date: r.end_date,
    days_count: r.is_half_day
      ? 0.5
      : (new Date(r.end_date).getTime() - new Date(r.start_date).getTime()) / 86400000 + 1,
    status: r.status,
    reason: r.reason ?? null,
  }))
}
