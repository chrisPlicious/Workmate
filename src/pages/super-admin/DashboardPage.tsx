import { useAuth } from '@/contexts/AuthContext'

export default function SuperAdminDashboardPage() {
  const { user } = useAuth()
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-on-surface">Super Admin</h1>
        <p className="mt-1 text-sm text-on-surface-variant">Welcome, {user?.full_name}</p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-outline-variant bg-white p-4">
          <div className="flex items-center gap-3 mb-3">
            <span className="material-symbols-outlined text-primary">security</span>
            <p className="text-sm font-semibold text-on-surface">Audit Logs</p>
          </div>
          <p className="text-xs text-on-surface-variant">
            Immutable record of all sensitive writes. Full viewer coming in Phase 1 final wiring.
          </p>
        </div>
        <div className="rounded-xl border border-outline-variant bg-white p-4">
          <div className="flex items-center gap-3 mb-3">
            <span className="material-symbols-outlined text-primary">settings</span>
            <p className="text-sm font-semibold text-on-surface">Company Settings</p>
          </div>
          <p className="text-xs text-on-surface-variant">
            Timezone: Asia/Manila · GPS: off · Cutoff: 09:00
          </p>
        </div>
      </div>
    </div>
  )
}
