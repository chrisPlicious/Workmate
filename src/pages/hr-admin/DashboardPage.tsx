import { useAuth } from '@/contexts/AuthContext'

export default function HrAdminDashboardPage() {
  const { user } = useAuth()
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-on-surface">HR Admin Dashboard</h1>
        <p className="mt-1 text-sm text-on-surface-variant">Welcome, {user?.full_name}</p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {['Headcount', 'On Leave Today', 'Pending Approvals', 'Attendance Rate'].map((label) => (
          <div
            key={label}
            className="rounded-xl border border-outline-variant bg-white p-4"
          >
            <p className="text-xs text-on-surface-variant">{label}</p>
            <p className="mt-1 text-2xl font-bold text-on-surface">—</p>
          </div>
        ))}
      </div>
      <div className="rounded-xl border border-dashed border-outline-variant bg-surface-low p-6 text-center">
        <span className="material-symbols-outlined text-outline icon-lg mb-2">construction</span>
        <p className="text-sm font-medium text-on-surface-variant">
          Full HR metrics, reports, and employee management — coming in Phase 2 & 8
        </p>
      </div>
    </div>
  )
}
