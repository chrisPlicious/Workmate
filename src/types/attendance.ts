export type AttendanceStatus = 'present' | 'absent' | 'late' | 'half_day' | 'on_leave'

export interface AttendanceLog {
  id: string
  user_id: string
  work_date: string
  clock_in_at: string | null
  clock_out_at: string | null
  status: AttendanceStatus
  location_lat: number | null
  location_lng: number | null
  created_at: string
  updated_at: string
}

export interface AttendanceLogWithUser extends AttendanceLog {
  user: {
    id: string
    full_name: string
    position: string | null
    avatar_url: string | null
    department: { id: string; name: string } | null
  } | null
}

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, string> = {
  present: 'Present',
  absent: 'Absent',
  late: 'Late',
  half_day: 'Half Day',
  on_leave: 'On Leave',
}

export const ATTENDANCE_STATUS_COLORS: Record<AttendanceStatus, string> = {
  present: 'border-green-200 bg-green-50 text-green-700',
  absent: 'border-red-200 bg-red-50 text-red-700',
  late: 'border-amber-200 bg-amber-50 text-amber-700',
  half_day: 'border-primary/20 bg-primary/5 text-primary',
  on_leave: 'border-secondary/30 bg-secondary/10 text-secondary',
}
