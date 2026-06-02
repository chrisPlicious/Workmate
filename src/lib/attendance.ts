import { supabase } from './supabase'
import type { AttendanceLog, AttendanceLogWithUser, CompanySettings } from '@/types'

function throwPg(error: { message: string }): never {
  throw new Error(error.message)
}

// ─── Company Settings ──────────────────────────────────────────────────────

export async function getCompanySettings(): Promise<CompanySettings> {
  const { data, error } = await supabase
    .from('company_settings')
    .select('*')
    .limit(1)
    .single()
  if (error) throwPg(error)
  return data as CompanySettings
}

// ─── Clock In ─────────────────────────────────────────────────────────────

export async function clockIn(
  locationLat: number | null,
  locationLng: number | null,
): Promise<string> {
  const { data, error } = await supabase.rpc('clock_in', {
    p_location_lat: locationLat,
    p_location_lng: locationLng,
  })
  if (error) throwPg(error)
  return data as string
}

// ─── Clock Out ────────────────────────────────────────────────────────────

export async function clockOut(): Promise<void> {
  const { error } = await supabase.rpc('clock_out')
  if (error) throwPg(error)
}

// ─── My Attendance ─────────────────────────────────────────────────────────

export async function getMyTodayLog(): Promise<AttendanceLog | null> {
  const { data, error } = await supabase
    .from('attendance_logs')
    .select('*')
    .eq('work_date', todayIso())
    .maybeSingle()
  if (error) throwPg(error)
  return data as AttendanceLog | null
}

export async function getMyAttendanceHistory(limit = 14): Promise<AttendanceLog[]> {
  const { data, error } = await supabase
    .from('attendance_logs')
    .select('*')
    .order('work_date', { ascending: false })
    .limit(limit)
  if (error) throwPg(error)
  return (data ?? []) as AttendanceLog[]
}

// ─── Team Attendance (manager) ─────────────────────────────────────────────

export async function getTeamAttendance(date?: string): Promise<AttendanceLogWithUser[]> {
  const { data, error } = await supabase
    .from('attendance_logs')
    .select(
      '*, user:user_id(id,full_name,position,avatar_url,department:departments!department_id(id,name))',
    )
    .eq('work_date', date ?? todayIso())
    .order('created_at', { ascending: true })
  if (error) throwPg(error)
  return (data ?? []) as AttendanceLogWithUser[]
}

// ─── Attendance Report (hr_admin) ──────────────────────────────────────────

export async function getAttendanceReport(params: {
  userId?: string
  startDate: string
  endDate: string
}): Promise<AttendanceLogWithUser[]> {
  let q = supabase
    .from('attendance_logs')
    .select(
      '*, user:user_id(id,full_name,position,avatar_url,department:departments!department_id(id,name))',
    )
    .gte('work_date', params.startDate)
    .lte('work_date', params.endDate)
    .order('work_date', { ascending: false })

  if (params.userId) q = q.eq('user_id', params.userId)

  const { data, error } = await q
  if (error) throwPg(error)
  return (data ?? []) as AttendanceLogWithUser[]
}

// ─── Helpers ──────────────────────────────────────────────────────────────

function todayIso(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function formatTime(ts: string | null, timezone: string): string {
  if (!ts) return '—'
  return new Date(ts).toLocaleTimeString('en-PH', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
  })
}
