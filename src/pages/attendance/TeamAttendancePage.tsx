import { useState, useEffect, useCallback } from 'react'
import { getTeamAttendance, getCompanySettings, formatTime } from '@/lib/attendance'
import type { AttendanceLogWithUser, CompanySettings } from '@/types'
import { ATTENDANCE_STATUS_LABELS, ATTENDANCE_STATUS_COLORS } from '@/types'

function StatusBadge({ status }: { status: AttendanceLogWithUser['status'] }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${ATTENDANCE_STATUS_COLORS[status]}`}
    >
      {ATTENDANCE_STATUS_LABELS[status]}
    </span>
  )
}

function Avatar({ user }: { user: AttendanceLogWithUser['user'] }) {
  const name = user?.full_name ?? '?'
  const initials = name.split(' ').slice(0, 2).map((n) => n[0]).join('').toUpperCase()
  if (user?.avatar_url) {
    return <img src={user.avatar_url} alt={name} className="h-7 w-7 rounded-full object-cover" />
  }
  return (
    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/20 text-[11px] font-bold text-primary">
      {initials}
    </div>
  )
}

function todayIso(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default function TeamAttendancePage() {
  const [date, setDate] = useState(todayIso())
  const [logs, setLogs] = useState<AttendanceLogWithUser[]>([])
  const [settings, setSettings] = useState<CompanySettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async (d: string) => {
    setLoading(true)
    setError(null)
    try {
      const [l, s] = await Promise.all([getTeamAttendance(d), getCompanySettings()])
      setLogs(l)
      setSettings(s)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load attendance')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load(date) }, [load, date])

  const tz = settings?.timezone ?? 'Asia/Manila'

  const counts = logs.reduce(
    (acc, l) => { acc[l.status] = (acc[l.status] ?? 0) + 1; return acc },
    {} as Record<string, number>,
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-on-surface">Team Attendance</h1>
          <p className="mt-0.5 text-sm text-on-surface-variant">Daily attendance board for direct reports</p>
        </div>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="rounded-lg border border-outline-variant px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
        />
      </div>

      {/* Summary chips */}
      {!loading && logs.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {(Object.entries(counts) as [AttendanceLogWithUser['status'], number][]).map(([status, count]) => (
            <span
              key={status}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${ATTENDANCE_STATUS_COLORS[status]}`}
            >
              {ATTENDANCE_STATUS_LABELS[status]}
              <span className="font-bold">{count}</span>
            </span>
          ))}
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="rounded-xl border border-error-container bg-error-container/30 p-4">
          <p className="text-sm text-error">{error}</p>
        </div>
      )}

      {/* Table */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <span className="material-symbols-outlined animate-spin text-primary text-4xl">progress_activity</span>
        </div>
      ) : logs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-outline-variant bg-surface-low p-8 text-center">
          <span className="material-symbols-outlined text-outline icon-lg mb-2">people</span>
          <p className="text-sm text-on-surface-variant">No attendance records for this date.</p>
          <p className="text-xs text-outline mt-1">Records appear after employees clock in or the absent cron runs.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-outline-variant bg-white">
          <table className="min-w-full divide-y divide-outline-variant">
            <thead className="bg-surface-low">
              <tr>
                {['Employee', 'Department', 'Status', 'Clock In', 'Clock Out'].map((h) => (
                  <th
                    key={h}
                    className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-on-surface-variant"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {logs.map((row) => (
                <tr key={row.id} className="hover:bg-surface-low transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar user={row.user} />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-on-surface truncate">
                          {row.user?.full_name ?? '—'}
                        </p>
                        {row.user?.position && (
                          <p className="text-xs text-on-surface-variant truncate">{row.user.position}</p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-sm text-on-surface-variant whitespace-nowrap">
                    {row.user?.department?.name ?? '—'}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <StatusBadge status={row.status} />
                  </td>
                  <td className="px-4 py-3 text-sm text-on-surface-variant whitespace-nowrap">
                    {formatTime(row.clock_in_at, tz)}
                  </td>
                  <td className="px-4 py-3 text-sm text-on-surface-variant whitespace-nowrap">
                    {formatTime(row.clock_out_at, tz)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
