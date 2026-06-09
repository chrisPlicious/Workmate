import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { getHrDashboardMetrics } from '@/lib/dashboard'
import type { HrDashboardMetrics } from '@/lib/dashboard'

interface MetricCard {
  label: string
  key: keyof HrDashboardMetrics
  icon: string
  format: (v: number) => string
  linkTo?: string
}

const METRICS: MetricCard[] = [
  { label: 'Headcount', key: 'headcount', icon: 'groups', format: (v) => String(v) },
  { label: 'On Leave Today', key: 'on_leave_today', icon: 'event_busy', format: (v) => String(v), linkTo: '/leave/approvals' },
  { label: 'Pending Approvals', key: 'pending_approvals', icon: 'pending_actions', format: (v) => String(v), linkTo: '/leave/approvals' },
  { label: 'Attendance Rate', key: 'attendance_rate', icon: 'schedule', format: (v) => `${v}%`, linkTo: '/hr-admin/attendance-report' },
  { label: 'Onboarding Complete', key: 'onboarding_completion_rate', icon: 'fact_check', format: (v) => `${v}%`, linkTo: '/hr-admin/onboarding' },
]

function MetricCardView({
  label, icon, value, format, linkTo, loading,
}: {
  label: string
  icon: string
  value: number | undefined
  format: (v: number) => string
  linkTo?: string
  loading: boolean
}) {
  const content = (
    <div className="rounded-xl border border-outline-variant bg-white p-4 hover:border-primary/40 transition-colors">
      <div className="flex items-start justify-between">
        <p className="text-xs text-on-surface-variant">{label}</p>
        <span className="material-symbols-outlined text-primary/60 text-[20px]">{icon}</span>
      </div>
      <p className="mt-2 text-2xl font-bold text-on-surface">
        {loading || value === undefined ? (
          <span className="inline-block h-7 w-12 animate-pulse rounded bg-outline-variant/40" />
        ) : (
          format(value)
        )}
      </p>
    </div>
  )

  if (linkTo && !loading && value !== undefined) {
    return <Link to={linkTo}>{content}</Link>
  }
  return content
}

export default function HrAdminDashboardPage() {
  const { user } = useAuth()
  const [metrics, setMetrics] = useState<HrDashboardMetrics | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    getHrDashboardMetrics()
      .then(setMetrics)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-on-surface">HR Admin Dashboard</h1>
        <p className="mt-1 text-sm text-on-surface-variant">Welcome, {user?.full_name}</p>
      </div>

      {error && (
        <div className="rounded-xl border border-error-container bg-error-container/30 p-4">
          <p className="text-sm text-error">{error}</p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {METRICS.map((m) => (
          <MetricCardView
            key={m.key}
            label={m.label}
            icon={m.icon}
            value={metrics?.[m.key]}
            format={m.format}
            linkTo={m.linkTo}
            loading={loading}
          />
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Quick links */}
        <div className="rounded-xl border border-outline-variant bg-white p-4">
          <h2 className="mb-3 text-sm font-semibold text-on-surface">Reports</h2>
          <div className="space-y-2">
            {[
              { label: 'Attendance Report', icon: 'summarize', to: '/hr-admin/attendance-report' },
              { label: 'Leave Report', icon: 'event_note', to: '/hr-admin/leave-report' },
              { label: 'Leave Approvals', icon: 'check_circle', to: '/leave/approvals' },
            ].map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-on-surface-variant hover:bg-surface-low hover:text-on-surface transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">{link.icon}</span>
                {link.label}
              </Link>
            ))}
          </div>
        </div>

        {/* Management links */}
        <div className="rounded-xl border border-outline-variant bg-white p-4">
          <h2 className="mb-3 text-sm font-semibold text-on-surface">Management</h2>
          <div className="space-y-2">
            {[
              { label: 'Employees', icon: 'person', to: '/directory' },
              { label: 'Onboarding', icon: 'fact_check', to: '/hr-admin/onboarding' },
              { label: 'Knowledge Base', icon: 'library_books', to: '/hr-admin/knowledge-base' },
              { label: 'Announcements', icon: 'campaign', to: '/hr-admin/announcements' },
            ].map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-on-surface-variant hover:bg-surface-low hover:text-on-surface transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">{link.icon}</span>
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
