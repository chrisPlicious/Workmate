import { useState, useEffect, useCallback } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { listUsers, listDepartments, DIRECTORY_PAGE_SIZE } from '@/lib/directory'
import type { UserWithRelations } from '@/lib/directory'
import type { Department, UserProfile } from '@/types'

function UserAvatar({ user }: { user: Pick<UserProfile, 'full_name' | 'avatar_url'> }) {
  const initials = user.full_name
    .split(' ')
    .slice(0, 2)
    .map((n) => n[0] ?? '')
    .join('')
    .toUpperCase()

  if (user.avatar_url) {
    return (
      <img
        src={user.avatar_url}
        alt={user.full_name}
        className="w-full h-full rounded-full object-cover border-2 border-surface-container-highest"
      />
    )
  }
  return (
    <div className="w-full h-full rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xl border-2 border-surface-container-highest">
      {initials}
    </div>
  )
}

type SortOption = 'name_asc' | 'department' | 'hire_date_desc'

export default function DirectoryPage() {
  const { user: currentUser } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [search, setSearch] = useState('')
  const [successMsg, setSuccessMsg] = useState<string | null>(
    (location.state as { success?: string } | null)?.success ?? null,
  )
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [deptFilter, setDeptFilter] = useState<string | null>(null)
  const [sort, setSort] = useState<SortOption>('name_asc')
  const [page, setPage] = useState(1)

  const [users, setUsers] = useState<UserWithRelations[]>([])
  const [total, setTotal] = useState(0)
  const [departments, setDepartments] = useState<Department[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300)
    return () => clearTimeout(t)
  }, [search])

  useEffect(() => { setPage(1) }, [debouncedSearch, deptFilter, sort])

  const fetchUsers = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await listUsers({
        search: debouncedSearch,
        departmentId: deptFilter,
        sort,
        page,
      })
      setUsers(result.users)
      setTotal(result.total)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load directory')
    } finally {
      setLoading(false)
    }
  }, [debouncedSearch, deptFilter, sort, page])

  useEffect(() => { fetchUsers() }, [fetchUsers])
  useEffect(() => { listDepartments().then(setDepartments).catch(() => {}) }, [])

  useEffect(() => {
    if (!successMsg) return
    const t = setTimeout(() => setSuccessMsg(null), 5000)
    return () => clearTimeout(t)
  }, [successMsg])

  const totalPages = Math.ceil(total / DIRECTORY_PAGE_SIZE)
  const canManage = currentUser?.role === 'hr_admin' || currentUser?.role === 'super_admin'

  return (
    <div className="flex-1 overflow-y-auto p-6 w-full max-w-[1440px] mx-auto">
      {successMsg && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-primary">
          <span className="material-symbols-outlined text-base">check_circle</span>
          {successMsg}
        </div>
      )}
      {/* Header */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-on-surface tracking-tight">Employee Directory</h1>
          <p className="mt-1 text-base text-on-surface-variant">
            Find and connect with colleagues across the organization.
          </p>
        </div>
        {canManage && (
          <div className="flex gap-2">
            <button
              onClick={() => navigate('/hr-admin/employees/new')}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-on-primary rounded-lg text-sm font-medium hover:opacity-90 transition-opacity"
            >
              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>person_add</span>
              Add Employee
            </button>
            <button
              onClick={() => navigate('/hr-admin/departments')}
              className="flex items-center gap-2 px-4 py-2 border border-outline-variant text-primary rounded-lg text-sm font-medium hover:bg-surface-container-low transition-colors"
            >
              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>apartment</span>
              Departments
            </button>
          </div>
        )}
      </div>

      {/* Toolbar */}
      <div className="bg-white border border-outline-variant rounded-xl p-4 mb-6 flex flex-col xl:flex-row gap-4 justify-between items-start xl:items-center shadow-sm">
        <div className="relative w-full xl:w-96 flex-shrink-0">
          <span
            className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline"
            style={{ fontSize: 20 }}
          >
            search
          </span>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, role, or email..."
            className="w-full pl-10 pr-4 py-2.5 bg-surface-container-lowest border border-outline-variant rounded-lg text-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-shadow"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto w-full pb-1 xl:pb-0 flex-1 min-w-0">
          <button
            onClick={() => setDeptFilter(null)}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors flex-shrink-0 ${
              deptFilter === null
                ? 'bg-primary text-on-primary border-primary'
                : 'bg-white text-on-surface-variant border-outline-variant hover:bg-surface-container-low'
            }`}
          >
            All Departments
          </button>
          {departments.map((d) => (
            <button
              key={d.id}
              onClick={() => setDeptFilter(d.id)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors flex-shrink-0 ${
                deptFilter === d.id
                  ? 'bg-primary text-on-primary border-primary'
                  : 'bg-white text-on-surface-variant border-outline-variant hover:bg-surface-container-low'
              }`}
            >
              {d.name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="text-xs text-outline">Sort by:</span>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortOption)}
            className="py-1.5 pl-3 pr-8 bg-transparent border-none text-on-surface text-sm focus:ring-0 cursor-pointer"
          >
            <option value="name_asc">Name (A-Z)</option>
            <option value="department">Department</option>
            <option value="hire_date_desc">Recent Hires</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-error-container text-on-error-container rounded-lg text-sm">{error}</div>
      )}

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="bg-white border border-outline-variant rounded-xl p-6 animate-pulse">
              <div className="w-20 h-20 rounded-full bg-surface-container-highest mx-auto mb-4" />
              <div className="h-4 bg-surface-container-highest rounded w-3/4 mx-auto mb-2" />
              <div className="h-3 bg-surface-container rounded w-1/2 mx-auto mb-3" />
              <div className="h-6 bg-surface-container rounded w-1/3 mx-auto" />
            </div>
          ))}
        </div>
      ) : users.length === 0 ? (
        <div className="text-center py-16 text-on-surface-variant">
          <span className="material-symbols-outlined text-5xl mb-3 block text-outline">group_off</span>
          <p className="text-base">No employees found</p>
          {search && <p className="text-sm mt-1">Try a different search term or clear filters</p>}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 mb-8">
          {users.map((u) => (
            <div
              key={u.id}
              className="bg-white border border-outline-variant rounded-xl p-6 flex flex-col items-center text-center hover:shadow-md transition-shadow"
            >
              <div className="w-20 h-20 rounded-full mb-4 overflow-hidden flex-shrink-0">
                <UserAvatar user={u} />
              </div>
              <h3 className="text-lg font-semibold text-on-surface mb-1 w-full truncate">{u.full_name}</h3>
              <p className="text-sm text-on-surface-variant mb-3 w-full truncate">
                {u.position || u.role}
              </p>
              {u.department?.name && (
                <span className="px-3 py-1 bg-surface-container-low text-on-surface-variant text-xs font-semibold rounded-md mb-4">
                  {u.department.name}
                </span>
              )}
              <div className="w-full flex justify-center gap-3 mt-auto border-t border-outline-variant pt-4">
                <a
                  href={`mailto:${u.email}`}
                  className="p-2 text-outline hover:text-primary bg-surface-container-lowest rounded-full border border-outline-variant hover:border-primary transition-colors"
                  title="Email"
                >
                  <span className="material-symbols-outlined" style={{ fontSize: 20 }}>mail</span>
                </a>
                <button
                  onClick={() => navigate(`/directory/${u.id}`)}
                  className="p-2 text-outline hover:text-primary bg-surface-container-lowest rounded-full border border-outline-variant hover:border-primary transition-colors"
                  title="View Profile"
                >
                  <span className="material-symbols-outlined" style={{ fontSize: 20 }}>person</span>
                </button>
                {canManage && (
                  <button
                    onClick={() => navigate(`/hr-admin/employees/${u.id}/edit`)}
                    className="p-2 text-outline hover:text-primary bg-surface-container-lowest rounded-full border border-outline-variant hover:border-primary transition-colors"
                    title="Edit Employee"
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: 20 }}>edit</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {!loading && totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-outline-variant py-4">
          <p className="text-xs text-on-surface-variant">
            Showing{' '}
            <span className="font-bold text-on-surface">{(page - 1) * DIRECTORY_PAGE_SIZE + 1}</span>
            {' '}–{' '}
            <span className="font-bold text-on-surface">{Math.min(page * DIRECTORY_PAGE_SIZE, total)}</span>
            {' '}of{' '}
            <span className="font-bold text-on-surface">{total}</span>
            {' '}employees
          </p>
          <div className="flex items-center gap-2">
            <button
              disabled={page === 1}
              onClick={() => setPage((p) => p - 1)}
              className="w-8 h-8 flex items-center justify-center rounded border border-outline-variant text-outline hover:text-primary hover:border-primary disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>chevron_left</span>
            </button>
            {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => i + 1).map((p) => (
              <button
                key={p}
                onClick={() => setPage(p)}
                className={`w-8 h-8 flex items-center justify-center rounded border text-xs font-semibold transition-colors ${
                  page === p
                    ? 'bg-primary text-on-primary border-primary'
                    : 'border-outline-variant text-on-surface hover:bg-surface-container-low'
                }`}
              >
                {p}
              </button>
            ))}
            <button
              disabled={page === totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="w-8 h-8 flex items-center justify-center rounded border border-outline-variant text-outline hover:text-primary hover:border-primary disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>chevron_right</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
