import { useState, useEffect, useCallback } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { listUsers, listDepartments, DIRECTORY_PAGE_SIZE } from '@/lib/directory'
import type { UserListItem } from '@/lib/directory'
import type { Department, UserProfile } from '@/types'
import EmptyState from '@/components/ui/EmptyState'
import Skeleton from '@/components/ui/Skeleton'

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

  const [users, setUsers] = useState<UserListItem[]>([])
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
          <h1 className="text-3xl font-bold tracking-tight text-on-surface [text-wrap:balance]">Employee Directory</h1>
          <p className="mt-1 text-base text-on-surface-variant">
            Find and connect with colleagues across the organization.
          </p>
        </div>
        {canManage && (
          <div className="flex gap-2">
            <button
              onClick={() => navigate('/hr-admin/employees/new')}
              className="btn btn-primary"
            >
              <span className="material-symbols-outlined icon-sm">person_add</span>
              Add Employee
            </button>
            <button
              onClick={() => navigate('/hr-admin/departments')}
              className="btn btn-secondary"
            >
              <span className="material-symbols-outlined icon-sm">apartment</span>
              Departments
            </button>
          </div>
        )}
      </div>

      {/* Toolbar */}
      <div className="bg-white border border-outline rounded-xl p-4 mb-6 flex flex-col xl:flex-row gap-4 justify-between items-start xl:items-center shadow-sm">
        <div className="relative w-full xl:w-96 flex-shrink-0">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant icon-sm">
            search
          </span>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, role, or email..."
            className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-outline bg-white text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/30 transition-all duration-150"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto w-full pb-1 xl:pb-0 flex-1 min-w-0">
          <button
            onClick={() => setDeptFilter(null)}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors flex-shrink-0 ${
              deptFilter === null
                ? 'bg-primary text-on-primary border-primary'
                : 'bg-white text-on-surface-variant border-outline hover:bg-surface-low'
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
                  : 'bg-white text-on-surface-variant border-outline hover:bg-surface-low'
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
            <div key={i} className="card p-6 flex flex-col items-center gap-3">
              <Skeleton className="w-20 h-20 rounded-full" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
              <Skeleton className="h-6 w-1/3" />
            </div>
          ))}
        </div>
      ) : users.length === 0 ? (
        <EmptyState
          icon="group_off"
          heading="No employees found"
          subtext={search ? 'Try a different search term or clear filters.' : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 mb-8">
          {users.map((u) => (
            <div
              key={u.id}
              className="card p-6 flex flex-col items-center text-center hover:shadow-md transition-shadow"
            >
              <div className="w-20 h-20 rounded-full mb-4 overflow-hidden flex-shrink-0">
                <UserAvatar user={u} />
              </div>
              <h3 className="text-lg font-semibold text-on-surface mb-1 w-full truncate">{u.full_name}</h3>
              <p className="text-sm text-on-surface-variant mb-3 w-full truncate">
                {u.position || u.role}
              </p>
              {u.department?.name && (
                <span className="badge bg-surface-low text-on-surface-variant mb-4 px-3 py-1 rounded-lg">
                  {u.department.name}
                </span>
              )}
              <div className="w-full flex justify-center gap-3 mt-auto border-t border-outline pt-4">
                <a
                  href={`mailto:${u.email}`}
                  className="p-2 text-on-surface-variant hover:text-primary bg-white rounded-full border border-outline hover:border-primary transition-colors"
                  title="Email"
                >
                  <span className="material-symbols-outlined icon-sm">mail</span>
                </a>
                <button
                  onClick={() => navigate(`/directory/${u.id}`)}
                  className="p-2 text-on-surface-variant hover:text-primary bg-white rounded-full border border-outline hover:border-primary transition-colors"
                  title="View Profile"
                >
                  <span className="material-symbols-outlined icon-sm">person</span>
                </button>
                {canManage && (
                  <button
                    onClick={() => navigate(`/hr-admin/employees/${u.id}/edit`)}
                    className="p-2 text-on-surface-variant hover:text-primary bg-white rounded-full border border-outline hover:border-primary transition-colors"
                    title="Edit Employee"
                  >
                    <span className="material-symbols-outlined icon-sm">edit</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {!loading && totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-outline py-4">
          <p className="text-xs text-on-surface-variant tabular">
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
              className="w-8 h-8 flex items-center justify-center rounded-lg border border-outline text-on-surface-variant hover:text-primary hover:border-primary disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <span className="material-symbols-outlined icon-sm">chevron_left</span>
            </button>
            {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => i + 1).map((p) => (
              <button
                key={p}
                onClick={() => setPage(p)}
                className={`w-8 h-8 flex items-center justify-center rounded-lg border text-xs font-semibold transition-colors ${
                  page === p
                    ? 'bg-primary text-on-primary border-primary'
                    : 'border-outline text-on-surface hover:bg-surface-low'
                }`}
              >
                {p}
              </button>
            ))}
            <button
              disabled={page === totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="w-8 h-8 flex items-center justify-center rounded-lg border border-outline text-on-surface-variant hover:text-primary hover:border-primary disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <span className="material-symbols-outlined icon-sm">chevron_right</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
