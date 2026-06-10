import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { listUsers } from '@/lib/directory'
import type { UserWithRelations } from '@/lib/directory'

export default function EmployeeLeavePickerPage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [users, setUsers] = useState<UserWithRelations[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchUsers = useCallback(async (q: string) => {
    setLoading(true)
    try {
      const result = await listUsers({ search: q, departmentId: null, sort: 'name_asc', page: 1 })
      setUsers(result.users)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load employees')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => fetchUsers(search), 300)
    return () => clearTimeout(timer)
  }, [search, fetchUsers])

  return (
    <div className="space-y-4 max-w-2xl">
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate('/leave')}
          className="rounded-lg p-1.5 text-on-surface-variant hover:bg-surface-low transition-colors"
        >
          <span className="material-symbols-outlined icon-sm">arrow_back</span>
        </button>
        <div>
          <h1 className="text-xl font-bold text-on-surface">File Leave for Employee</h1>
          <p className="text-sm text-on-surface-variant">Select the employee you are filing leave for.</p>
        </div>
      </div>

      <div className="relative">
        <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant icon-sm">search</span>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, email, or position…"
          autoFocus
          className="w-full rounded-lg border border-outline-variant bg-white pl-10 pr-4 py-3 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
        />
      </div>

      {error && (
        <div className="rounded-lg border border-error-container bg-error-container/30 px-4 py-3 text-sm text-error">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-12">
          <span className="material-symbols-outlined animate-spin text-primary text-4xl">progress_activity</span>
        </div>
      ) : users.length === 0 ? (
        <div className="rounded-xl border border-dashed border-outline-variant p-8 text-center">
          <span className="material-symbols-outlined text-outline icon-lg mb-2">person_search</span>
          <p className="text-sm text-on-surface-variant">No employees found.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-outline-variant bg-white divide-y divide-outline-variant">
          {users.map((u) => (
            <button
              key={u.id}
              onClick={() => navigate(`/leave/file-for-employee/${u.id}`)}
              className="w-full flex items-center gap-3 px-4 py-3 hover:bg-surface-low transition-colors text-left"
            >
              {u.avatar_url ? (
                <img src={u.avatar_url} alt="" className="h-9 w-9 rounded-full object-cover flex-shrink-0" />
              ) : (
                <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <span className="text-sm font-semibold text-primary">
                    {u.full_name.charAt(0).toUpperCase()}
                  </span>
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-on-surface truncate">{u.full_name}</p>
                <p className="text-xs text-on-surface-variant truncate">
                  {u.position ?? 'No position'}{u.department ? ` · ${u.department.name}` : ''}
                </p>
              </div>
              <span className="material-symbols-outlined text-on-surface-variant icon-sm flex-shrink-0">chevron_right</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
