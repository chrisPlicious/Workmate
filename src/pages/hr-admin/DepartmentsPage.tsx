import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import {
  listDepartments,
  createDepartment,
  updateDepartment,
  listUsers,
} from '@/lib/directory'
import type { Department, UserProfile } from '@/types'

export default function DepartmentsPage() {
  const { user: currentUser } = useAuth()
  const navigate = useNavigate()

  const [departments, setDepartments] = useState<Department[]>([])
  const [managers, setManagers] = useState<Pick<UserProfile, 'id' | 'full_name'>[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [showForm, setShowForm] = useState(false)
  const [editingDept, setEditingDept] = useState<Department | null>(null)
  const [formName, setFormName] = useState('')
  const [formManagerId, setFormManagerId] = useState('')
  const [saving, setSaving] = useState(false)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([
      listDepartments(),
      listUsers({ search: '', departmentId: null, sort: 'name_asc', page: 1 }),
    ])
      .then(([depts, result]) => {
        setDepartments(depts)
        setManagers(
          result.users.filter((u) =>
            ['manager', 'hr_admin', 'super_admin'].includes(u.role),
          ),
        )
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load'))
      .finally(() => setLoading(false))
  }, [])

  function openCreate() {
    setEditingDept(null)
    setFormName('')
    setFormManagerId('')
    setShowForm(true)
  }

  function openEdit(d: Department) {
    setEditingDept(d)
    setFormName(d.name)
    setFormManagerId(d.manager_id ?? '')
    setShowForm(true)
  }

  async function handleSave() {
    if (!formName.trim()) return
    setSaving(true)
    setError(null)
    try {
      const managerId = formManagerId || null
      if (editingDept) {
        const updated = await updateDepartment(editingDept.id, {
          name: formName.trim(),
          manager_id: managerId,
        })
        setDepartments((prev) => prev.map((d) => (d.id === editingDept.id ? updated : d)))
        setSuccessMsg(`Department "${formName.trim()}" updated.`)
      } else {
        const created = await createDepartment(formName.trim(), managerId)
        setDepartments((prev) => [...prev, created])
        setSuccessMsg(`Department "${formName.trim()}" created.`)
      }
      setShowForm(false)
      setTimeout(() => setSuccessMsg(null), 5000)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  if (!currentUser || !['hr_admin', 'super_admin'].includes(currentUser.role)) {
    return <div className="p-6 text-center text-on-surface-variant">Access denied.</div>
  }

  return (
    <div className="flex-1 overflow-y-auto p-6 max-w-3xl mx-auto w-full">
      <div className="flex items-center gap-3 mb-6">
        <button
          onClick={() => navigate('/directory')}
          className="p-2 rounded-lg hover:bg-surface-container-low text-on-surface-variant transition-colors"
        >
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
        <h1 className="text-2xl font-bold text-on-surface flex-1">Department Management</h1>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-on-primary rounded-lg text-sm font-medium hover:opacity-90 transition-opacity"
        >
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>add</span>
          Add Department
        </button>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-error-container text-on-error-container rounded-lg text-sm">
          {error}
        </div>
      )}

      {successMsg && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-primary">
          <span className="material-symbols-outlined text-base">check_circle</span>
          {successMsg}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="bg-white border border-outline-variant rounded-xl p-4 animate-pulse h-16"
            />
          ))}
        </div>
      ) : departments.length === 0 ? (
        <div className="text-center py-16 text-on-surface-variant">
          <span className="material-symbols-outlined text-5xl mb-3 block text-outline">
            apartment
          </span>
          <p className="text-base">No departments yet</p>
          <button
            onClick={openCreate}
            className="mt-4 text-primary text-sm hover:underline"
          >
            Create the first department
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {departments.map((d) => {
            const mgr = managers.find((m) => m.id === d.manager_id)
            return (
              <div
                key={d.id}
                className="bg-white border border-outline-variant rounded-xl p-4 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <span className="material-symbols-outlined text-primary">apartment</span>
                  </div>
                  <div>
                    <p className="font-medium text-on-surface text-sm">{d.name}</p>
                    <p className="text-xs text-on-surface-variant">
                      {mgr ? `Manager: ${mgr.full_name}` : 'No manager assigned'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => openEdit(d)}
                  className="p-2 rounded-lg text-on-surface-variant hover:bg-surface-container-low hover:text-primary transition-colors"
                >
                  <span className="material-symbols-outlined text-base">edit</span>
                </button>
              </div>
            )
          })}
        </div>
      )}

      {/* Department form modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl p-6 max-w-sm w-full">
            <h3 className="text-lg font-semibold text-on-surface mb-4">
              {editingDept ? 'Edit Department' : 'New Department'}
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1.5">
                  Department Name *
                </label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full px-3 py-2 border border-outline-variant rounded-lg text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                  autoFocus
                  onKeyDown={(e) => e.key === 'Enter' && handleSave()}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1.5">
                  Manager
                </label>
                <select
                  value={formManagerId}
                  onChange={(e) => setFormManagerId(e.target.value)}
                  className="w-full px-3 py-2 border border-outline-variant rounded-lg text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary bg-white"
                >
                  <option value="">No manager</option>
                  {managers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.full_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowForm(false)}
                disabled={saving}
                className="flex-1 px-4 py-2 border border-outline-variant text-on-surface rounded-lg text-sm hover:bg-surface-container-low transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving || !formName.trim()}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-primary text-on-primary rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-60 transition-opacity"
              >
                {saving && (
                  <span
                    className="material-symbols-outlined animate-spin"
                    style={{ fontSize: 16 }}
                  >
                    progress_activity
                  </span>
                )}
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
