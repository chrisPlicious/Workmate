import { useAuth } from '@/contexts/AuthContext'

export default function ManagerDashboardPage() {
  const { user } = useAuth()
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-on-surface">Manager Dashboard</h1>
        <p className="mt-1 text-sm text-on-surface-variant">Welcome, {user?.full_name}</p>
      </div>
      <div className="rounded-xl border border-dashed border-outline-variant bg-surface-low p-6 text-center">
        <span className="material-symbols-outlined text-outline icon-lg mb-2">construction</span>
        <p className="text-sm font-medium text-on-surface-variant">
          Team calendar, pending approvals, and attendance overview — coming in Phase 8
        </p>
      </div>
    </div>
  )
}
