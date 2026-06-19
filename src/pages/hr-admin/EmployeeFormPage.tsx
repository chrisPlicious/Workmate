import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import {
  getUser,
  updateEmployee,
  deactivateEmployee,
  inviteEmployee,
  listDepartments,
  listUsers,
} from '@/lib/directory'
import { writeAudit } from '@/lib/audit'
import type { UserProfile, Department } from '@/types'
import { ROLE_LABELS } from '@/types'

interface FormState {
  full_name: string
  email: string
  role: UserProfile['role']
  department_id: string
  manager_id: string
  position: string
  phone: string
  hire_date: string
  birthday: string
}

const EMPTY_FORM: FormState = {
  full_name: '',
  email: '',
  role: 'employee',
  department_id: '',
  manager_id: '',
  position: '',
  phone: '',
  hire_date: '',
  birthday: '',
}

export default function EmployeeFormPage() {
  const { userId } = useParams<{ userId: string }>()
  const navigate = useNavigate()
  const { user: currentUser } = useAuth()
  const isEdit = !!userId

  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [departments, setDepartments] = useState<Department[]>([])
  const [potentialManagers, setPotentialManagers] = useState<Pick<UserProfile, 'id' | 'full_name'>[]>([])
  const [originalProfile, setOriginalProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(isEdit)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showDeactivateConfirm, setShowDeactivateConfirm] = useState(false)

  useEffect(() => {
    Promise.all([
      listDepartments(),
      listUsers({ search: '', departmentId: null, sort: 'name_asc', page: 1 }),
    ]).then(([depts, result]) => {
      setDepartments(depts)
      setPotentialManagers(
        result.users.filter((u) =>
          ['manager', 'hr_admin', 'super_admin'].includes(u.role) && u.id !== userId,
        ),
      )
    })
  }, [userId])

  useEffect(() => {
    if (!userId) return
    getUser(userId)
      .then((p) => {
        setOriginalProfile(p)
        setForm({
          full_name: p.full_name,
          email: p.email,
          role: p.role,
          department_id: p.department_id ?? '',
          manager_id: p.manager_id ?? '',
          position: p.position ?? '',
          phone: p.phone ?? '',
          hire_date: p.hire_date ?? '',
          birthday: p.birthday ?? '',
        })
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load employee'))
      .finally(() => setLoading(false))
  }, [userId])

  function setField(field: keyof FormState, value: string) {
    setForm((f) => ({ ...f, [field]: value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.full_name.trim() || !form.email.trim()) {
      setError('Full name and email are required')
      return
    }
    setSaving(true)
    setError(null)

    const patch = {
      full_name: form.full_name.trim(),
      email: form.email.trim(),
      role: form.role,
      department_id: form.department_id || null,
      manager_id: form.manager_id || null,
      position: form.position.trim() || null,
      phone: form.phone.trim() || null,
      hire_date: form.hire_date || null,
      birthday: form.birthday || null,
    }

    try {
      if (isEdit && userId) {
        await updateEmployee(userId, patch)
        await writeAudit({
          action: 'profile.update',
          entityType: 'user',
          entityId: userId,
          before: originalProfile
            ? { role: originalProfile.role, department_id: originalProfile.department_id }
            : null,
          after: { role: patch.role, department_id: patch.department_id },
        })
        navigate('/directory', { state: { success: `${patch.full_name}'s profile updated.` } })
      } else {
        await inviteEmployee(patch)
        navigate('/directory', { state: { success: `Invite sent to ${patch.email}. They'll receive an email to set their password.` } })
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  async function handleDeactivate() {
    if (!userId) return
    setSaving(true)
    try {
      await deactivateEmployee(userId)
      await writeAudit({ action: 'profile.deactivate', entityType: 'user', entityId: userId })
      navigate('/directory', { state: { success: `${form.full_name} has been deactivated.` } })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Deactivate failed')
      setSaving(false)
      setShowDeactivateConfirm(false)
    }
  }

  if (!currentUser || !['hr_admin', 'super_admin'].includes(currentUser.role)) {
    return <div className="p-6 text-center text-on-surface-variant">Access denied.</div>
  }

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center h-64">
        <span className="material-symbols-outlined animate-spin text-primary text-4xl">
          progress_activity
        </span>
      </div>
    )
  }

  return (
    <div className="flex-1 overflow-y-auto p-6 max-w-2xl mx-auto w-full">
      <div className="flex items-center gap-3 mb-6">
        <button
          onClick={() => navigate('/directory')}
          className="p-2 rounded-lg hover:bg-surface-container-low text-on-surface-variant transition-colors"
        >
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
        <h1 className="text-2xl font-bold text-on-surface">
          {isEdit ? 'Edit Employee' : 'Add Employee'}
        </h1>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-error-container text-on-error-container rounded-lg text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Personal information */}
        <div className="bg-white border border-outline-variant rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-on-surface">Personal Information</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1.5">
                Full Name *
              </label>
              <input
                type="text"
                value={form.full_name}
                onChange={(e) => setField('full_name', e.target.value)}
                required
                className="w-full px-3 py-2 border border-outline-variant rounded-lg text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1.5">
                Email *
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setField('email', e.target.value)}
                required
                disabled={isEdit}
                className="w-full px-3 py-2 border border-outline-variant rounded-lg text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:bg-surface-container disabled:text-on-surface-variant"
              />
              {isEdit && (
                <p className="text-xs text-on-surface-variant mt-1">Email cannot be changed here</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1.5">
                Phone
              </label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setField('phone', e.target.value)}
                className="w-full px-3 py-2 border border-outline-variant rounded-lg text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1.5">
                Birthday
              </label>
              <input
                type="date"
                value={form.birthday}
                onChange={(e) => setField('birthday', e.target.value)}
                className="w-full px-3 py-2 border border-outline-variant rounded-lg text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>
        </div>

        {/* Employment details */}
        <div className="bg-white border border-outline-variant rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-on-surface">Employment Details</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1.5">
                Role
              </label>
              <select
                value={form.role}
                onChange={(e) => setField('role', e.target.value)}
                className="w-full px-3 py-2 border border-outline-variant rounded-lg text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary bg-white"
              >
                {(Object.entries(ROLE_LABELS) as [UserProfile['role'], string][]).map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1.5">
                Position / Title
              </label>
              <input
                type="text"
                value={form.position}
                onChange={(e) => setField('position', e.target.value)}
                className="w-full px-3 py-2 border border-outline-variant rounded-lg text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1.5">
                Department
              </label>
              <select
                value={form.department_id}
                onChange={(e) => setField('department_id', e.target.value)}
                className="w-full px-3 py-2 border border-outline-variant rounded-lg text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary bg-white"
              >
                <option value="">No department</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1.5">
                Manager
              </label>
              <select
                value={form.manager_id}
                onChange={(e) => setField('manager_id', e.target.value)}
                className="w-full px-3 py-2 border border-outline-variant rounded-lg text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary bg-white"
              >
                <option value="">No manager</option>
                {potentialManagers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1.5">
                Hire Date
              </label>
              <input
                type="date"
                value={form.hire_date}
                onChange={(e) => setField('hire_date', e.target.value)}
                className="w-full px-3 py-2 border border-outline-variant rounded-lg text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-3 justify-between">
          {isEdit && originalProfile?.is_active && (
            <button
              type="button"
              onClick={() => setShowDeactivateConfirm(true)}
              className="flex items-center gap-2 px-4 py-2 border border-error text-error rounded-lg text-sm font-medium hover:bg-error-container transition-colors"
            >
              <span className="material-symbols-outlined text-base">person_off</span>
              Deactivate
            </button>
          )}
          <div className="flex gap-3 ml-auto">
            <button
              type="button"
              onClick={() => navigate('/directory')}
              className="px-4 py-2 border border-outline-variant text-on-surface rounded-lg text-sm hover:bg-surface-container-low transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-on-primary rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-60 transition-opacity"
            >
              {saving && (
                <span className="material-symbols-outlined animate-spin" style={{ fontSize: 16 }}>
                  progress_activity
                </span>
              )}
              {isEdit ? 'Save Changes' : 'Send Invite'}
            </button>
          </div>
        </div>
      </form>

      {/* Deactivate confirmation dialog */}
      {showDeactivateConfirm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl p-6 max-w-sm w-full">
            <h3 className="text-lg font-semibold text-on-surface mb-2">Deactivate Employee</h3>
            <p className="text-sm text-on-surface-variant mb-6">
              This will soft-delete the employee. Their history and audit trail will be preserved.
              The account can be reactivated by an admin if needed.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowDeactivateConfirm(false)}
                disabled={saving}
                className="flex-1 px-4 py-2 border border-outline-variant text-on-surface rounded-lg text-sm hover:bg-surface-container-low transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleDeactivate}
                disabled={saving}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-error text-on-error rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-60 transition-opacity"
              >
                {saving && (
                  <span className="material-symbols-outlined animate-spin" style={{ fontSize: 16 }}>
                    progress_activity
                  </span>
                )}
                Deactivate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
