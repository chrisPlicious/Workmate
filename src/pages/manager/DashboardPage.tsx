import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { getPendingApprovalsForReviewer } from '@/lib/leave'
import { getTeamAttendance } from '@/lib/attendance'
import { getTeamLeaveCalendar } from '@/lib/dashboard'
import type { LeaveRequestWithRelations, AttendanceLogWithUser } from '@/types'
import type { TeamLeaveEntry } from '@/lib/dashboard'
import { ATTENDANCE_STATUS_LABELS, ATTENDANCE_STATUS_COLORS } from '@/types'

function todayIso() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function addDays(isoDate: string, days: number) {
  const d = new Date(isoDate + 'T00:00:00')
  d.setDate(d.getDate() + days)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function fmtDate(iso: string) {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-PH', {
    month: 'short', day: 'numeric',
  })
}

const STATUS_LABEL: Record<string, string> = {
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
}
const STATUS_COLOR: Record<string, string> = {
  pending: 'bg-warning/10 text-warning border-warning/20',
  approved: 'bg-success/10 text-success border-success/20',
  rejected: 'bg-error/10 text-error border-error/20',
  cancelled: 'border-outline-variant text-on-surface-variant',
}

export default function ManagerDashboardPage() {
  const { user } = useAuth()
  const [pendingLeave, setPendingLeave] = useState<LeaveRequestWithRelations[]>([])
  const [teamAttendance, setTeamAttendance] = useState<AttendanceLogWithUser[]>([])
  const [calendar, setCalendar] = useState<TeamLeaveEntry[]>([])
  const [loading, setLoading] = useState(true)

  const today = todayIso()
  const twoWeeksOut = addDays(today, 13)

  useEffect(() => {
    Promise.all([
      getPendingApprovalsForReviewer(),
      getTeamAttendance(today),
      getTeamLeaveCalendar(today, twoWeeksOut),
    ])
      .then(([pending, attendance, cal]) => {
        setPendingLeave(pending)
        setTeamAttendance(attendance)
        setCalendar(cal)
      })
      .finally(() => setLoading(false))
  }, [])

  const presentCount = teamAttendance.filter((r) => r.status === 'present' || r.status === 'late').length
  const onLeaveCount = teamAttendance.filter((r) => r.status === 'on_leave').length

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-bold text-on-surface">Manager Dashboard</h1>
          <p className="mt-1 text-sm text-on-surface-variant">Welcome, {user?.full_name}</p>
        </div>
        <p className="text-xs text-on-surface-variant">{new Date().toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Present Today', value: loading ? null : presentCount, icon: 'check_circle', color: 'text-success' },
          { label: 'On Leave', value: loading ? null : onLeaveCount, icon: 'event_busy', color: 'text-warning' },
          { label: 'Pending Approvals', value: loading ? null : pendingLeave.length, icon: 'pending_actions', color: 'text-primary' },
        ].map((s) => (
          <div key={s.label} className="rounded-xl border border-outline-variant bg-white p-4">
            <div className="flex items-start justify-between">
              <p className="text-xs text-on-surface-variant">{s.label}</p>
              <span className={`material-symbols-outlined text-[18px] ${s.color}`}>{s.icon}</span>
            </div>
            <p className="mt-2 text-2xl font-bold text-on-surface">
              {s.value === null ? (
                <span className="inline-block h-7 w-8 animate-pulse rounded bg-outline-variant/40" />
              ) : (
                s.value
              )}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Pending leave queue */}
        <div className="rounded-xl border border-outline-variant bg-white">
          <div className="flex items-center justify-between border-b border-outline-variant px-4 py-3">
            <h2 className="text-sm font-semibold text-on-surface">Pending Leave Requests</h2>
            <Link to="/leave/approvals" className="text-xs text-primary hover:underline">View all</Link>
          </div>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <span className="material-symbols-outlined animate-spin text-primary text-3xl">progress_activity</span>
            </div>
          ) : pendingLeave.length === 0 ? (
            <div className="px-4 py-6 text-center">
              <span className="material-symbols-outlined text-outline text-3xl">check_circle</span>
              <p className="mt-1 text-sm text-on-surface-variant">No pending approvals</p>
            </div>
          ) : (
            <ul className="divide-y divide-outline-variant">
              {pendingLeave.slice(0, 5).map((req) => {
                const requester = req.user as any
                return (
                  <li key={req.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                      {(requester?.full_name ?? '?').charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-on-surface">{requester?.full_name ?? '—'}</p>
                      <p className="text-xs text-on-surface-variant">
                        {req.leave_type?.name} · {fmtDate(req.start_date)}
                        {req.start_date !== req.end_date ? ` – ${fmtDate(req.end_date)}` : ''}
                      </p>
                    </div>
                    <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium ${STATUS_COLOR[req.status]}`}>
                      {STATUS_LABEL[req.status]}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
          {pendingLeave.length > 5 && (
            <div className="border-t border-outline-variant px-4 py-2 text-center">
              <Link to="/leave/approvals" className="text-xs text-primary hover:underline">
                +{pendingLeave.length - 5} more
              </Link>
            </div>
          )}
        </div>

        {/* Team attendance today */}
        <div className="rounded-xl border border-outline-variant bg-white">
          <div className="flex items-center justify-between border-b border-outline-variant px-4 py-3">
            <h2 className="text-sm font-semibold text-on-surface">Team Attendance Today</h2>
            <Link to="/attendance/team" className="text-xs text-primary hover:underline">View all</Link>
          </div>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <span className="material-symbols-outlined animate-spin text-primary text-3xl">progress_activity</span>
            </div>
          ) : teamAttendance.length === 0 ? (
            <div className="px-4 py-6 text-center">
              <span className="material-symbols-outlined text-outline text-3xl">schedule</span>
              <p className="mt-1 text-sm text-on-surface-variant">No attendance records yet today</p>
            </div>
          ) : (
            <ul className="divide-y divide-outline-variant">
              {teamAttendance.slice(0, 5).map((log) => {
                const member = log.user as any
                return (
                  <li key={log.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                      {(member?.full_name ?? '?').charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-on-surface">{member?.full_name ?? '—'}</p>
                      <p className="text-xs text-on-surface-variant">{member?.position ?? member?.department?.name ?? ''}</p>
                    </div>
                    <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium ${ATTENDANCE_STATUS_COLORS[log.status]}`}>
                      {ATTENDANCE_STATUS_LABELS[log.status]}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
          {teamAttendance.length > 5 && (
            <div className="border-t border-outline-variant px-4 py-2 text-center">
              <Link to="/attendance/team" className="text-xs text-primary hover:underline">
                +{teamAttendance.length - 5} more
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Team availability calendar (next 14 days) */}
      <div className="rounded-xl border border-outline-variant bg-white">
        <div className="flex items-center justify-between border-b border-outline-variant px-4 py-3">
          <h2 className="text-sm font-semibold text-on-surface">Team Leave — Next 14 Days</h2>
        </div>
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <span className="material-symbols-outlined animate-spin text-primary text-3xl">progress_activity</span>
          </div>
        ) : calendar.length === 0 ? (
          <div className="px-4 py-6 text-center">
            <span className="material-symbols-outlined text-outline text-3xl">event_available</span>
            <p className="mt-1 text-sm text-on-surface-variant">No approved leave in next 14 days</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-outline-variant">
              <thead className="bg-surface-low">
                <tr>
                  {['Employee', 'Leave Type', 'From', 'To', 'Days'].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {calendar.map((entry) => (
                  <tr key={entry.id} className="hover:bg-surface-low transition-colors">
                    <td className="px-4 py-3 text-sm font-medium text-on-surface whitespace-nowrap">{entry.full_name}</td>
                    <td className="px-4 py-3 text-sm text-on-surface-variant whitespace-nowrap">{entry.leave_type}</td>
                    <td className="px-4 py-3 text-sm text-on-surface-variant whitespace-nowrap">{fmtDate(entry.start_date)}</td>
                    <td className="px-4 py-3 text-sm text-on-surface-variant whitespace-nowrap">{fmtDate(entry.end_date)}</td>
                    <td className="px-4 py-3 text-sm text-on-surface-variant whitespace-nowrap">{entry.days_count}d</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
