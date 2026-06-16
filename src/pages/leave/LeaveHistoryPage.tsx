import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { getMyLeaveRequests, getMyBalances, cancelLeaveRequest, endorseLeaveRequest } from '@/lib/leave'
import type { LeaveRequestWithRelations, LeaveBalanceWithType } from '@/types'
import { STATUS_LABELS, STATUS_COLORS } from '@/types'

const HR_ROLES = ['hr_admin', 'super_admin'] as const

function BalanceCard({ balance }: { balance: LeaveBalanceWithType }) {
  const remaining = balance.entitled_hours - balance.used_hours - balance.pending_hours
  return (
    <div className="rounded-xl border border-outline-variant bg-white p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant mb-3">
        {balance.leave_type?.name ?? 'Leave'}
      </p>
      <div className="grid grid-cols-4 gap-2 text-center">
        {[
          { label: 'Entitled', value: balance.entitled_hours },
          { label: 'Used', value: balance.used_hours },
          { label: 'Pending', value: balance.pending_hours },
          { label: 'Balance', value: remaining, highlight: true },
        ].map(({ label, value, highlight }) => (
          <div key={label}>
            <p className={`text-lg font-bold ${highlight ? 'text-primary' : 'text-on-surface'}`}>
              {value.toFixed(3)}
            </p>
            <p className="text-[10px] text-on-surface-variant mt-0.5">{label}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

function StatusBadge({ status }: { status: LeaveRequestWithRelations['status'] }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  )
}

export default function LeaveHistoryPage() {
  const { user } = useAuth()
  const [requests, setRequests] = useState<LeaveRequestWithRelations[]>([])
  const [balances, setBalances] = useState<LeaveBalanceWithType[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionInFlight, setActionInFlight] = useState<string | null>(null)

  async function load() {
    try {
      const [reqs, bals] = await Promise.all([getMyLeaveRequests(), getMyBalances()])
      setRequests(reqs)
      setBalances(bals)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load leave data')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  async function handleEndorse(id: string) {
    if (!confirm('Endorse this leave request? Your leave balance will be reserved and the request will enter the approval chain.')) return
    setActionInFlight(id)
    try {
      await endorseLeaveRequest(id)
      await load()
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Failed to endorse request')
    } finally {
      setActionInFlight(null)
    }
  }

  async function handleCancel(id: string) {
    if (!confirm('Withdraw/cancel this leave request?')) return
    setActionInFlight(id)
    try {
      await cancelLeaveRequest(id)
      await load()
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Failed to cancel request')
    } finally {
      setActionInFlight(null)
    }
  }

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center py-16">
        <span className="material-symbols-outlined animate-spin text-primary text-4xl">progress_activity</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-xl border border-error-container bg-error-container/30 p-6 text-center">
        <p className="text-sm text-error">{error}</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-on-surface">Leave</h1>
          <p className="mt-0.5 text-sm text-on-surface-variant">
            {new Date().getFullYear()} — {user?.full_name}
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          {HR_ROLES.includes(user?.role as typeof HR_ROLES[number]) && (
            <Link
              to="/leave/file-for-employee"
              className="inline-flex items-center gap-2 rounded-lg border border-outline-variant bg-white px-4 py-2 text-sm font-medium text-on-surface hover:bg-surface-low transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]">person_add</span>
              File Leave for Employee
            </Link>
          )}
          <Link
            to="/leave/apply"
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary-700 transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            Apply for Leave
          </Link>
        </div>
      </div>

      {/* Balance cards */}
      {balances.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {balances.map((b) => <BalanceCard key={b.id} balance={b} />)}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-outline-variant bg-surface-low p-6 text-center">
          <span className="material-symbols-outlined text-outline icon-lg mb-2">event_available</span>
          <p className="text-sm text-on-surface-variant">No leave balances set up yet.</p>
          <p className="text-xs text-outline mt-1">Ask your HR admin to configure leave allocations.</p>
        </div>
      )}

      {/* Unit note */}
      <p className="text-xs text-on-surface-variant">Unit: hours &nbsp;·&nbsp; 1 work day = 8h &nbsp;·&nbsp; Half day = 4h</p>

      {/* Request history */}
      <div>
        <h2 className="mb-3 text-sm font-semibold text-on-surface">Request History</h2>
        {requests.length === 0 ? (
          <div className="rounded-xl border border-dashed border-outline-variant bg-surface-low p-8 text-center">
            <span className="material-symbols-outlined text-outline icon-lg mb-2">inbox</span>
            <p className="text-sm text-on-surface-variant">No leave requests yet.</p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-outline-variant bg-white">
            <table className="min-w-full divide-y divide-outline-variant">
              <thead className="bg-surface-low">
                <tr>
                  {['Type', 'Dates', 'Hours', 'Reason', 'Status', ''].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {requests.map((r) => (
                  <tr key={r.id} className="hover:bg-surface-low transition-colors">
                    <td className="px-4 py-3 text-sm font-medium text-on-surface whitespace-nowrap">
                      {r.leave_type?.name ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-sm text-on-surface-variant whitespace-nowrap">
                      {r.start_date === r.end_date
                        ? r.start_date
                        : `${r.start_date} – ${r.end_date}`}
                      {r.is_half_day && <span className="ml-1 text-xs text-on-surface-variant">(half)</span>}
                    </td>
                    <td className="px-4 py-3 text-sm text-on-surface whitespace-nowrap">
                      {Number(r.hours_requested).toFixed(3)}h
                    </td>
                    <td className="px-4 py-3 text-sm text-on-surface-variant max-w-[200px] truncate">
                      {r.reason ?? '—'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusBadge status={r.status} />
                      {/* Show who has signed off at each stage */}
                      {r.checker1 && (
                        <p className="mt-0.5 text-xs text-on-surface-variant">
                          HR: {r.checker1.full_name}
                        </p>
                      )}
                      {r.checker2 && (
                        <p className="mt-0.5 text-xs text-on-surface-variant">
                          Mgr: {r.checker2.full_name}
                        </p>
                      )}
                      {r.reviewer_comment && (
                        <p className="mt-1 text-xs text-on-surface-variant truncate max-w-[160px]">
                          {r.reviewer_comment}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-right">
                      {r.status === 'draft' && (
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleEndorse(r.id)}
                            disabled={actionInFlight === r.id}
                            className="text-xs font-medium text-primary hover:underline disabled:opacity-50"
                          >
                            {actionInFlight === r.id ? 'Endorsing…' : 'Endorse'}
                          </button>
                          <span className="text-outline-variant">|</span>
                          <button
                            onClick={() => handleCancel(r.id)}
                            disabled={actionInFlight === r.id}
                            className="text-xs text-error hover:underline disabled:opacity-50"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                      {(r.status === 'pending_checker1' || r.status === 'pending_checker2' || r.status === 'pending_approver') && (
                        <button
                          onClick={() => handleCancel(r.id)}
                          disabled={actionInFlight === r.id}
                          className="text-xs text-error hover:underline disabled:opacity-50"
                        >
                          {actionInFlight === r.id ? 'Withdrawing…' : 'Withdraw'}
                        </button>
                      )}
                    </td>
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
