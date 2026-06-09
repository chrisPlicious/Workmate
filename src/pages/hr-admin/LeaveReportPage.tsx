import { useState, useEffect, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import { getLeaveReport } from '@/lib/dashboard'
import type { LeaveReportRow } from '@/lib/dashboard'

interface Department {
  id: string
  name: string
}

const STATUS_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' },
]

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-warning/10 text-warning border-warning/20',
  approved: 'bg-success/10 text-success border-success/20',
  rejected: 'bg-error/10 text-error border-error/20',
  cancelled: 'border-outline-variant text-on-surface-variant',
}

function firstOfMonthIso() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
}

function todayIso() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function fmtDate(iso: string) {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-PH', {
    month: 'short', day: 'numeric', year: 'numeric',
  })
}

export default function LeaveReportPage() {
  const [departments, setDepartments] = useState<Department[]>([])
  const [departmentId, setDepartmentId] = useState('')
  const [startDate, setStartDate] = useState(firstOfMonthIso())
  const [endDate, setEndDate] = useState(todayIso())
  const [status, setStatus] = useState('all')
  const [rows, setRows] = useState<LeaveReportRow[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('departments')
      .select('id, name')
      .order('name')
      .then(({ data }) => setDepartments((data ?? []) as Department[]))
  }, [])

  const runReport = useCallback(async () => {
    if (!startDate || !endDate) return
    setLoading(true)
    setError(null)
    try {
      const data = await getLeaveReport({
        departmentId: departmentId || undefined,
        startDate,
        endDate,
        status,
      })
      setRows(data)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load report')
    } finally {
      setLoading(false)
    }
  }, [departmentId, startDate, endDate, status])

  function exportCsv() {
    const csvRows = [
      ['Employee', 'Department', 'Leave Type', 'Start Date', 'End Date', 'Days', 'Status', 'Reason'],
      ...rows.map((r) => [
        r.full_name,
        r.department,
        r.leave_type,
        r.start_date,
        r.end_date,
        String(r.days_count),
        r.status,
        r.reason ?? '',
      ]),
    ]
    const csv = csvRows
      .map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `leave-report-${startDate}-to-${endDate}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-on-surface">Leave Report</h1>
        <p className="mt-0.5 text-sm text-on-surface-variant">Filter by department, date range, and status</p>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-outline-variant bg-white p-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label htmlFor="lr-dept" className="mb-1 block text-xs font-medium text-on-surface-variant">Department</label>
            <select
              id="lr-dept"
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className="w-full rounded-lg border border-outline-variant px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="">All departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="lr-start" className="mb-1 block text-xs font-medium text-on-surface-variant">Start Date</label>
            <input
              id="lr-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-lg border border-outline-variant px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <div>
            <label htmlFor="lr-end" className="mb-1 block text-xs font-medium text-on-surface-variant">End Date</label>
            <input
              id="lr-end"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-lg border border-outline-variant px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <div>
            <label htmlFor="lr-status" className="mb-1 block text-xs font-medium text-on-surface-variant">Status</label>
            <select
              id="lr-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full rounded-lg border border-outline-variant px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            >
              {STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <button
              onClick={runReport}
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

      {error && (
        <div className="rounded-xl border border-error-container bg-error-container/30 p-4">
          <p className="text-sm text-error">{error}</p>
        </div>
      )}

      {rows.length > 0 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-on-surface-variant">
            <span className="font-medium text-on-surface">{rows.length}</span> records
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

      {rows.length > 0 ? (
        <div className="overflow-hidden rounded-xl border border-outline-variant bg-white">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-outline-variant">
              <thead className="bg-surface-low">
                <tr>
                  {['Employee', 'Department', 'Leave Type', 'From', 'To', 'Days', 'Status'].map((h) => (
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
                {rows.map((row) => (
                  <tr key={row.id} className="hover:bg-surface-low transition-colors">
                    <td className="px-4 py-3 text-sm font-medium text-on-surface whitespace-nowrap">{row.full_name}</td>
                    <td className="px-4 py-3 text-sm text-on-surface-variant whitespace-nowrap">{row.department || '—'}</td>
                    <td className="px-4 py-3 text-sm text-on-surface-variant whitespace-nowrap">{row.leave_type}</td>
                    <td className="px-4 py-3 text-sm text-on-surface-variant whitespace-nowrap">{fmtDate(row.start_date)}</td>
                    <td className="px-4 py-3 text-sm text-on-surface-variant whitespace-nowrap">{fmtDate(row.end_date)}</td>
                    <td className="px-4 py-3 text-sm text-on-surface-variant whitespace-nowrap">{row.days_count}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[row.status] ?? ''}`}>
                        {row.status.charAt(0).toUpperCase() + row.status.slice(1)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        !loading && (
          <div className="rounded-xl border border-dashed border-outline-variant bg-surface-low p-8 text-center">
            <span className="material-symbols-outlined text-outline icon-lg mb-2">event_note</span>
            <p className="text-sm text-on-surface-variant">Run the report to see leave records.</p>
          </div>
        )
      )}
    </div>
  )
}
