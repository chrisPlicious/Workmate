import { useState, useEffect, useCallback } from 'react'
import { getAttendanceReport, getCompanySettings, formatTime } from '@/lib/attendance'
import { supabase } from '@/lib/supabase'
import type { AttendanceLogWithUser, CompanySettings, UserProfile } from '@/types'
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

function todayIso(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function firstOfMonthIso(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
}

export default function AttendanceReportPage() {
  const [employees, setEmployees] = useState<UserProfile[]>([])
  const [userId, setUserId] = useState('')
  const [startDate, setStartDate] = useState(firstOfMonthIso())
  const [endDate, setEndDate] = useState(todayIso())
  const [logs, setLogs] = useState<AttendanceLogWithUser[]>([])
  const [settings, setSettings] = useState<CompanySettings | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function loadMeta() {
      const [{ data: empData }, s] = await Promise.all([
        supabase
          .from('users')
          .select('id,full_name,email,role,department_id,manager_id,position,phone,avatar_url,hire_date,birthday,is_active,deleted_at,web_push_subscription,created_at,updated_at')
          .eq('is_active', true)
          .order('full_name'),
        getCompanySettings(),
      ])
      setEmployees((empData ?? []) as UserProfile[])
      setSettings(s)
    }
    loadMeta()
  }, [])

  const load = useCallback(async () => {
    if (!startDate || !endDate) return
    setLoading(true)
    setError(null)
    try {
      const data = await getAttendanceReport({
        userId: userId || undefined,
        startDate,
        endDate,
      })
      setLogs(data)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load report')
    } finally {
      setLoading(false)
    }
  }, [userId, startDate, endDate])

  function exportCsv() {
    const tz = settings?.timezone ?? 'Asia/Manila'
    const rows = [
      ['Employee', 'Department', 'Date', 'Status', 'Clock In', 'Clock Out'],
      ...logs.map((row) => [
        row.user?.full_name ?? '',
        row.user?.department?.name ?? '',
        row.work_date,
        ATTENDANCE_STATUS_LABELS[row.status],
        formatTime(row.clock_in_at, tz),
        formatTime(row.clock_out_at, tz),
      ]),
    ]
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `attendance-${startDate}-to-${endDate}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const tz = settings?.timezone ?? 'Asia/Manila'

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-on-surface">Attendance Report</h1>
        <p className="mt-0.5 text-sm text-on-surface-variant">Filter by employee and date range</p>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-outline-variant bg-white p-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-1">
            <label className="mb-1 block text-xs font-medium text-on-surface-variant">Employee</label>
            <select
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              className="w-full rounded-lg border border-outline-variant px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="">All employees</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>{e.full_name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-on-surface-variant">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-lg border border-outline-variant px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-on-surface-variant">End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-lg border border-outline-variant px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <div className="flex items-end">
            <button
              onClick={load}
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {loading ? (
                <span className="material-symbols-outlined animate-spin text-[18px]">progress_activity</span>
              ) : (
                <span className="material-symbols-outlined text-[18px]">search</span>
              )}
              {loading ? 'Loading…' : 'Run Report'}
            </button>
          </div>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-xl border border-error-container bg-error-container/30 p-4">
          <p className="text-sm text-error">{error}</p>
        </div>
      )}

      {/* Results */}
      {logs.length > 0 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-on-surface-variant">
            <span className="font-medium text-on-surface">{logs.length}</span> records
          </p>
          <button
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-outline-variant px-3 py-1.5 text-xs font-medium text-on-surface hover:bg-surface-low transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]">download</span>
            Export CSV
          </button>
        </div>
      )}

      {logs.length > 0 ? (
        <div className="overflow-hidden rounded-xl border border-outline-variant bg-white">
          <table className="min-w-full divide-y divide-outline-variant">
            <thead className="bg-surface-low">
              <tr>
                {['Employee', 'Department', 'Date', 'Status', 'Clock In', 'Clock Out'].map((h) => (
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
                  <td className="px-4 py-3 text-sm font-medium text-on-surface whitespace-nowrap">
                    {row.user?.full_name ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-sm text-on-surface-variant whitespace-nowrap">
                    {row.user?.department?.name ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-sm text-on-surface-variant whitespace-nowrap">
                    {new Date(row.work_date + 'T00:00:00').toLocaleDateString('en-PH', {
                      weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
                    })}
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
      ) : (
        !loading && (
          <div className="rounded-xl border border-dashed border-outline-variant bg-surface-low p-8 text-center">
            <span className="material-symbols-outlined text-outline icon-lg mb-2">schedule</span>
            <p className="text-sm text-on-surface-variant">Run the report to see attendance records.</p>
          </div>
        )
      )}
    </div>
  )
}
