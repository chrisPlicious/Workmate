import { useState, useEffect } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { getPendingApprovalsForReviewer, approveLeaveRequest, rejectLeaveRequest } from '@/lib/leave'
import type { LeaveRequestWithRelations } from '@/types'
import { STATUS_LABELS, roleAtLeast } from '@/types'

function Avatar({ user }: { user: LeaveRequestWithRelations['user'] }) {
  if (!user) return null
  const initials = user.full_name.split(' ').slice(0, 2).map((n) => n[0]).join('').toUpperCase()
  return user.avatar_url ? (
    <img src={user.avatar_url} alt={user.full_name} className="h-8 w-8 rounded-full object-cover" />
  ) : (
    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
      {initials}
    </div>
  )
}

function StageBadge({ status }: { status: LeaveRequestWithRelations['status'] }) {
  const stageColors: Partial<Record<LeaveRequestWithRelations['status'], string>> = {
    pending_checker1: 'bg-blue-50 text-blue-700 border-blue-200',
    pending_checker2: 'bg-purple-50 text-purple-700 border-purple-200',
    pending_approver: 'bg-amber-50 text-amber-700 border-amber-200',
  }
  const cls = stageColors[status]
  if (!cls) return null
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${cls}`}>
      {STATUS_LABELS[status]}
    </span>
  )
}

interface ReviewModalProps {
  request: LeaveRequestWithRelations
  onClose: () => void
  onDone: (action: 'approve' | 'reject') => void
}

function ReviewModal({ request, onClose, onDone }: ReviewModalProps) {
  const [comment, setComment] = useState('')
  const [loading, setLoading] = useState<'approve' | 'reject' | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function handle(action: 'approve' | 'reject') {
    setLoading(action)
    setError(null)
    try {
      if (action === 'approve') {
        await approveLeaveRequest(request.id, comment.trim() || null)
      } else {
        await rejectLeaveRequest(request.id, comment.trim() || null)
      }
      onDone(action)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Action failed')
      setLoading(null)
    }
  }

  const isApprover = request.status === 'pending_approver'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-xl border border-outline-variant bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 className="text-base font-semibold text-on-surface">Review Leave Request</h2>
            <div className="mt-1">
              <StageBadge status={request.status} />
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-on-surface-variant hover:bg-surface-low">
            <span className="material-symbols-outlined icon-sm">close</span>
          </button>
        </div>

        <div className="mb-4 rounded-lg bg-surface-low p-4 space-y-2 text-sm">
          <div className="flex items-center gap-3">
            <Avatar user={request.user} />
            <div>
              <p className="font-medium text-on-surface">{request.user?.full_name}</p>
              <p className="text-xs text-on-surface-variant">{request.user?.position ?? request.user?.department?.name}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-2 text-xs">
            <div><span className="text-on-surface-variant">Type: </span><span className="font-medium">{request.leave_type?.name}</span></div>
            <div><span className="text-on-surface-variant">Hours: </span><span className="font-medium">{Number(request.hours_requested).toFixed(3)}h</span></div>
            <div><span className="text-on-surface-variant">From: </span><span className="font-medium">{request.start_date}</span></div>
            <div><span className="text-on-surface-variant">To: </span><span className="font-medium">{request.end_date}</span></div>
          </div>
          {request.reason && (
            <p className="pt-2 text-xs text-on-surface-variant border-t border-outline-variant">
              <span className="font-medium text-on-surface">Reason: </span>{request.reason}
            </p>
          )}
          {/* Show prior sign-offs */}
          {request.checker1 && (
            <p className="pt-2 text-xs text-on-surface-variant border-t border-outline-variant">
              <span className="font-medium text-on-surface">HR (Checker 1): </span>{request.checker1.full_name}
            </p>
          )}
          {request.checker2 && (
            <p className="text-xs text-on-surface-variant">
              <span className="font-medium text-on-surface">Manager (Checker 2): </span>{request.checker2.full_name}
            </p>
          )}
        </div>

        <div className="mb-4">
          <label className="mb-1.5 block text-sm font-medium text-on-surface">Comment (optional)</label>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={3}
            placeholder="Add a note for the employee…"
            className="w-full resize-none rounded-lg border border-outline-variant bg-white px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        {error && (
          <p className="mb-3 rounded-lg bg-error-container/30 px-3 py-2 text-sm text-error">{error}</p>
        )}

        <div className="flex gap-3">
          <button
            onClick={() => handle('reject')}
            disabled={!!loading}
            className="flex-1 rounded-lg border border-error px-4 py-2.5 text-sm font-medium text-error hover:bg-error-container/20 transition-colors disabled:opacity-50"
          >
            {loading === 'reject' ? 'Rejecting…' : 'Reject'}
          </button>
          <button
            onClick={() => handle('approve')}
            disabled={!!loading}
            className="flex-1 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-on-primary hover:bg-primary-700 transition-colors disabled:opacity-50"
          >
            {loading === 'approve' ? 'Approving…' : isApprover ? 'Final Approve' : 'Approve'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function LeaveApprovalsPage() {
  const { user } = useAuth()
  const [requests, setRequests] = useState<LeaveRequestWithRelations[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reviewing, setReviewing] = useState<LeaveRequestWithRelations | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  // ceo can also access this page (they see pending_approver items)
  const canAccess = !!user && (roleAtLeast(user.role, 'manager') || user.role === 'ceo')

  async function load() {
    try {
      setLoading(true)
      const data = await getPendingApprovalsForReviewer()
      setRequests(data)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  useEffect(() => {
    if (!successMsg) return
    const t = setTimeout(() => setSuccessMsg(null), 5000)
    return () => clearTimeout(t)
  }, [successMsg])

  if (!canAccess) {
    return (
      <div className="rounded-xl border border-outline-variant bg-white p-8 text-center">
        <p className="text-sm text-on-surface-variant">Access denied.</p>
      </div>
    )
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
      {reviewing && (
        <ReviewModal
          request={reviewing}
          onClose={() => setReviewing(null)}
          onDone={(action) => {
            setReviewing(null)
            setSuccessMsg(action === 'approve' ? 'Leave request approved.' : 'Leave request rejected.')
            load()
          }}
        />
      )}

      {successMsg && (
        <div className="flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-primary">
          <span className="material-symbols-outlined text-base">check_circle</span>
          {successMsg}
        </div>
      )}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-on-surface">Leave Approvals</h1>
          <p className="text-sm text-on-surface-variant">Requests awaiting your action.</p>
        </div>
        <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-700">
          {requests.length} pending
        </span>
      </div>

      {requests.length === 0 ? (
        <div className="rounded-xl border border-dashed border-outline-variant bg-surface-low p-12 text-center">
          <span className="material-symbols-outlined text-outline icon-lg mb-2">check_circle</span>
          <p className="text-sm font-medium text-on-surface-variant">All caught up!</p>
          <p className="text-xs text-outline mt-1">No pending leave requests.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {requests.map((r) => (
            <div
              key={r.id}
              className="flex items-center gap-4 rounded-xl border border-outline-variant bg-white p-4 hover:border-primary/30 transition-colors"
            >
              <Avatar user={r.user} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-semibold text-on-surface">{r.user?.full_name}</p>
                  <StageBadge status={r.status} />
                </div>
                <p className="text-xs text-on-surface-variant truncate">
                  {r.leave_type?.name} &nbsp;·&nbsp;
                  {r.start_date === r.end_date ? r.start_date : `${r.start_date} – ${r.end_date}`}
                  &nbsp;·&nbsp; {Number(r.hours_requested).toFixed(3)}h
                  {r.is_half_day && ' (half-day)'}
                </p>
                {r.reason && (
                  <p className="mt-0.5 text-xs text-on-surface-variant truncate max-w-xs">{r.reason}</p>
                )}
              </div>
              <div className="shrink-0 text-right">
                <p className="text-xs text-on-surface-variant mb-2">
                  {new Date(r.created_at).toLocaleDateString()}
                </p>
                <button
                  onClick={() => setReviewing(r)}
                  className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-on-primary hover:bg-primary-700 transition-colors"
                >
                  Review
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
