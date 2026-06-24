import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { getMyTodayLog, getMyAttendanceHistory, getCompanySettings } from '@/lib/attendance'
import { getMyBalances, getMyLeaveRequests } from '@/lib/leave'
import { getMyOnboardingProgress } from '@/lib/onboarding'
import type { AttendanceLog, LeaveBalanceWithType, LeaveRequestWithRelations, OnboardingProgressWithTask } from '@/types'
import type { CompanySettings } from '@/types'
import EmptyState from '@/components/ui/EmptyState'

function QuickActionCard({
  icon,
  label,
  sublabel,
  description,
  onClick,
}: {
  icon: string
  label: string
  sublabel?: string
  description: string
  onClick?: () => void
}) {
  return (
    <button
      onClick={onClick}
      className="flex flex-col gap-3 rounded-xl border border-outline-variant bg-white p-4 text-left hover:border-primary/40 hover:shadow-sm transition-all"
    >
      <span className="material-symbols-outlined text-primary icon-lg">{icon}</span>
      {sublabel && <p className="text-xs font-medium text-on-surface-variant">{sublabel}</p>}
      <div>
        <p className="text-sm font-semibold text-on-surface">{label}</p>
        <p className="mt-0.5 text-xs text-on-surface-variant">{description}</p>
      </div>
    </button>
  )
}

const LEAVE_STATUS_COLOR: Record<string, string> = {
  pending: 'bg-warning/10 text-warning border-warning/20',
  approved: 'bg-success/10 text-success border-success/20',
  rejected: 'bg-error/10 text-error border-error/20',
  cancelled: 'border-outline-variant text-on-surface-variant',
}

const ATTENDANCE_STATUS_COLOR: Record<string, string> = {
  present: 'bg-success/10 text-success',
  late: 'bg-warning/10 text-warning',
  absent: 'bg-error/10 text-error',
  on_leave: 'bg-primary/10 text-primary',
  half_day: 'bg-primary-50 text-primary-700',
}

function fmtTime(ts: string | null, timezone: string) {
  if (!ts) return '—'
  return new Date(ts).toLocaleTimeString('en-PH', {
    hour: '2-digit', minute: '2-digit', timeZone: timezone,
  })
}

function fmtDate(iso: string) {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-PH', {
    month: 'short', day: 'numeric',
  })
}

export default function EmployeeDashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const firstName = user?.full_name.split(' ')[0] ?? ''

  const [todayLog, setTodayLog] = useState<AttendanceLog | null>(null)
  const [recentAttendance, setRecentAttendance] = useState<AttendanceLog[]>([])
  const [balances, setBalances] = useState<LeaveBalanceWithType[]>([])
  const [recentLeave, setRecentLeave] = useState<LeaveRequestWithRelations[]>([])
  const [onboarding, setOnboarding] = useState<OnboardingProgressWithTask[]>([])
  const [settings, setSettings] = useState<CompanySettings | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      getMyTodayLog(),
      getMyAttendanceHistory(5),
      getMyBalances(),
      getMyLeaveRequests(),
      getMyOnboardingProgress(),
      getCompanySettings(),
    ]).then(([today, history, bal, leave, ob, cfg]) => {
      setTodayLog(today)
      setRecentAttendance(history)
      setBalances(bal)
      setRecentLeave(leave.slice(0, 3))
      setOnboarding(ob)
      setSettings(cfg)
    }).finally(() => setLoading(false))
  }, [])

  const timezone = settings?.timezone ?? 'Asia/Manila'

  const totalHours = balances.reduce((s, b) => {
    const rem = b.entitled_hours - b.used_hours - b.pending_hours
    return s + Math.max(0, rem)
  }, 0)
  const balanceSublabel = loading ? 'Loading…' : `${Math.round(totalHours / 8)}d remaining`

  const obTotal = onboarding.length
  const obDone = onboarding.filter((o) => o.is_complete).length
  const obPct = obTotal > 0 ? Math.round((obDone / obTotal) * 100) : 100
  const obComplete = obPct === 100

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div>
        <h1 className="text-xl font-bold tracking-tight text-on-surface [text-wrap:balance]">
          {greeting}, {firstName}
        </h1>
        <p className="mt-1 text-sm text-on-surface-variant">
          {new Date().toLocaleDateString('en-PH', {
            weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
          })}
        </p>
      </div>

      {/* Quick actions */}
      <div>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
          Quick actions
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <QuickActionCard
            icon="schedule"
            label="Clock in"
            sublabel="Record attendance"
            description="Clock in or out for today."
            onClick={() => navigate('/attendance')}
          />
          <QuickActionCard
            icon="event_available"
            label="Apply leave"
            sublabel={balanceSublabel}
            description="Request time off or sick leave."
            onClick={() => navigate('/leave/apply')}
          />
          <QuickActionCard
            icon="receipt_long"
            label="View payslip"
            sublabel="Latest"
            description="Access your salary details."
            onClick={() => navigate('/notifications')}
          />
          <QuickActionCard
            icon="auto_awesome"
            label="Ask HR"
            sublabel="AI powered"
            description="Instant answers to policy questions."
            onClick={() => navigate('/ai/chat')}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Today's Attendance */}
        <div className="glass-panel p-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-on-surface">Today's Attendance</h3>
            <button
              onClick={() => navigate('/attendance')}
              className="text-xs text-primary hover:underline"
            >
              View all
            </button>
          </div>

          {loading ? (
            <div className="h-16 animate-pulse rounded-lg bg-surface-low" />
          ) : todayLog ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${ATTENDANCE_STATUS_COLOR[todayLog.status] ?? 'bg-surface-low text-on-surface-variant'}`}>
                  {todayLog.status.replace('_', ' ')}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <p className="text-on-surface-variant">Clock in</p>
                  <p className="font-medium text-on-surface">{fmtTime(todayLog.clock_in_at, timezone)}</p>
                </div>
                <div>
                  <p className="text-on-surface-variant">Clock out</p>
                  <p className="font-medium text-on-surface">{fmtTime(todayLog.clock_out_at, timezone)}</p>
                </div>
              </div>
            </div>
          ) : (
            <EmptyState icon="schedule" heading="Not clocked in today" subtext="Use Clock in to record your attendance." />
          )}

          {/* Recent 4 days */}
          {!loading && recentAttendance.length > 0 && (
            <div className="mt-3 space-y-1 border-t border-outline-variant pt-3">
              {recentAttendance.slice(0, 4).map((a) => (
                <div key={a.id} className="flex items-center justify-between text-xs">
                  <span className="text-on-surface-variant">{fmtDate(a.work_date)}</span>
                  <span className={`rounded-full px-2 py-0.5 font-medium capitalize ${ATTENDANCE_STATUS_COLOR[a.status] ?? 'bg-surface-low text-on-surface-variant'}`}>
                    {a.status.replace('_', ' ')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Leave Balances */}
        <div className="glass-panel p-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-on-surface">Leave Balances</h3>
            <button
              onClick={() => navigate('/leave')}
              className="text-xs text-primary hover:underline"
            >
              View all
            </button>
          </div>

          {loading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-8 animate-pulse rounded bg-surface-low" />
              ))}
            </div>
          ) : balances.length === 0 ? (
            <EmptyState icon="event_available" heading="No leave balances" subtext="Leave balances will appear here once configured." />
          ) : (
            <div className="space-y-3">
              {balances.slice(0, 4).map((b) => {
                const remaining = Math.max(0, b.entitled_hours - b.used_hours - b.pending_hours)
                const pct = b.entitled_hours > 0 ? (remaining / b.entitled_hours) * 100 : 0
                return (
                  <div key={b.id}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-on-surface font-medium">{b.leave_type?.name}</span>
                      <span className="text-on-surface-variant">
                        {Math.round(remaining / 8)}d / {Math.round(b.entitled_hours / 8)}d
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-surface-low overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* Recent leave requests */}
          {!loading && recentLeave.length > 0 && (
            <div className="mt-3 space-y-1.5 border-t border-outline-variant pt-3">
              <p className="text-xs font-medium text-on-surface-variant">Recent requests</p>
              {recentLeave.map((r) => (
                <div key={r.id} className="flex items-center justify-between text-xs">
                  <span className="text-on-surface truncate max-w-[120px]">
                    {r.leave_type?.name} · {fmtDate(r.start_date)}
                  </span>
                  <span className={`rounded-full border px-2 py-0.5 text-xs font-medium capitalize ${LEAVE_STATUS_COLOR[r.status] ?? ''}`}>
                    {r.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Onboarding Progress */}
        {!obComplete && (
          <div className="glass-panel p-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-on-surface">Onboarding</h3>
              <button
                onClick={() => navigate('/onboarding')}
                className="text-xs text-primary hover:underline"
              >
                View all
              </button>
            </div>

            {loading ? (
              <div className="h-16 animate-pulse rounded-lg bg-surface-low" />
            ) : (
              <div className="space-y-3">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-on-surface-variant">{obDone} of {obTotal} tasks done</span>
                    <span className="font-semibold text-primary">{obPct}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-surface-low overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${obPct}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  {onboarding
                    .filter((o) => !o.is_complete)
                    .slice(0, 3)
                    .map((o) => (
                      <div key={o.id} className="flex items-center gap-2 text-xs">
                        <span className="material-symbols-outlined icon-sm text-on-surface-variant">
                          radio_button_unchecked
                        </span>
                        <span className="text-on-surface truncate">{o.task?.title}</span>
                        {o.task?.is_required && (
                          <span className="ml-auto shrink-0 rounded-full bg-error/10 px-1.5 py-0.5 text-xs font-medium text-error">
                            Required
                          </span>
                        )}
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* If onboarding complete, show a completion card */}
        {obComplete && !loading && obTotal > 0 && (
          <div className="glass-panel border-success/30 bg-success/5 p-6 flex flex-col items-center justify-center text-center">
            <span className="material-symbols-outlined text-success mb-2 icon-lg">
              task_alt
            </span>
            <p className="text-sm font-semibold text-success">Onboarding complete!</p>
            <p className="mt-1 text-xs text-on-surface-variant">All {obTotal} tasks finished.</p>
          </div>
        )}
      </div>
    </div>
  )
}
