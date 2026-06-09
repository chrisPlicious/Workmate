import { useState, useEffect } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { listLeaveTypes, createLeaveType, updateLeaveType } from '@/lib/leave'
import type { LeaveType } from '@/types'
import { roleAtLeast } from '@/types'

interface TypeFormProps {
  initial?: LeaveType | null
  onSave: (data: Pick<LeaveType, 'name' | 'max_hours_per_year' | 'is_paid' | 'allows_half_day' | 'requires_attachment'>) => Promise<void>
  onClose: () => void
}

function TypeForm({ initial, onSave, onClose }: TypeFormProps) {
  const [name, setName] = useState(initial?.name ?? '')
  const [maxHours, setMaxHours] = useState(initial?.max_hours_per_year.toString() ?? '')
  const [isPaid, setIsPaid] = useState(initial?.is_paid ?? true)
  const [allowsHalfDay, setAllowsHalfDay] = useState(initial?.allows_half_day ?? true)
  const [requiresAttachment, setRequiresAttachment] = useState(initial?.requires_attachment ?? false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const hours = parseFloat(maxHours)
    if (isNaN(hours) || hours < 0) {
      setError('Max hours must be a valid number ≥ 0')
      return
    }
    setSaving(true)
    setError(null)
    try {
      await onSave({ name: name.trim(), max_hours_per_year: hours, is_paid: isPaid, allows_half_day: allowsHalfDay, requires_attachment: requiresAttachment })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed')
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-xl border border-outline-variant bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-on-surface">
            {initial ? 'Edit Leave Type' : 'New Leave Type'}
          </h2>
          <button onClick={onClose} className="rounded-lg p-1 text-on-surface-variant hover:bg-surface-low">
            <span className="material-symbols-outlined icon-sm">close</span>
          </button>
        </div>

        <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-on-surface">Name <span className="text-error">*</span></label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder="e.g. Vacation Leave"
              className="rounded-lg border border-outline-variant bg-white px-3 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-on-surface">Max Hours / Year <span className="text-error">*</span></label>
            <input
              type="number"
              step="0.001"
              min="0"
              value={maxHours}
              onChange={(e) => setMaxHours(e.target.value)}
              required
              placeholder="e.g. 80"
              className="rounded-lg border border-outline-variant bg-white px-3 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <div className="flex flex-col gap-2">
            {[
              { label: 'Paid leave', checked: isPaid, onChange: setIsPaid },
              { label: 'Allows half-day requests', checked: allowsHalfDay, onChange: setAllowsHalfDay },
              { label: 'Requires attachment (e.g. medical certificate)', checked: requiresAttachment, onChange: setRequiresAttachment },
            ].map(({ label, checked, onChange }) => (
              <label key={label} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => onChange(e.target.checked)}
                  className="h-4 w-4 rounded border-outline-variant text-primary focus:ring-primary"
                />
                <span className="text-sm text-on-surface">{label}</span>
              </label>
            ))}
          </div>

          {error && <p className="text-sm text-error">{error}</p>}

          <div className="flex justify-end gap-3 pt-2 border-t border-outline-variant">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm font-medium text-on-surface-variant hover:bg-surface-low transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary-700 transition-colors disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function LeaveTypesPage() {
  const { user } = useAuth()
  const [types, setTypes] = useState<LeaveType[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [modal, setModal] = useState<'new' | LeaveType | null>(null)

  const canAccess = !!user && roleAtLeast(user.role, 'hr_admin')

  async function load() {
    try {
      const data = await listLeaveTypes(false)
      setTypes(data)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  async function handleSave(data: Pick<LeaveType, 'name' | 'max_hours_per_year' | 'is_paid' | 'allows_half_day' | 'requires_attachment'>) {
    if (modal === 'new') {
      await createLeaveType(data)
    } else if (modal && typeof modal === 'object') {
      await updateLeaveType(modal.id, data)
    }
    setModal(null)
    await load()
  }

  async function handleToggleActive(type: LeaveType) {
    await updateLeaveType(type.id, { is_active: !type.is_active })
    await load()
  }

  if (!canAccess) {
    return (
      <div className="rounded-xl border border-outline-variant bg-white p-8 text-center">
        <p className="text-sm text-on-surface-variant">Access denied.</p>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center py-16">
        <span className="material-symbols-outlined animate-spin text-primary text-4xl">progress_activity</span>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {modal !== null && (
        <TypeForm
          initial={modal === 'new' ? null : modal}
          onSave={handleSave}
          onClose={() => setModal(null)}
        />
      )}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-on-surface">Leave Types</h1>
          <p className="text-sm text-on-surface-variant">Configure leave entitlements. Unit: hours.</p>
        </div>
        <button
          onClick={() => setModal('new')}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary-700 transition-colors"
        >
          <span className="material-symbols-outlined text-[18px]">add</span>
          Add Type
        </button>
      </div>

      {error && <p className="text-sm text-error">{error}</p>}

      {types.length === 0 ? (
        <div className="rounded-xl border border-dashed border-outline-variant bg-surface-low p-8 text-center">
          <p className="text-sm text-on-surface-variant">No leave types configured.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-outline-variant bg-white">
          <table className="min-w-full divide-y divide-outline-variant">
            <thead className="bg-surface-low">
              <tr>
                {['Name', 'Max Hours/Year', 'Paid', 'Half-Day', 'Attachment', 'Status', ''].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {types.map((t) => (
                <tr key={t.id} className="hover:bg-surface-low transition-colors">
                  <td className="px-4 py-3 text-sm font-medium text-on-surface">{t.name}</td>
                  <td className="px-4 py-3 text-sm text-on-surface">{Number(t.max_hours_per_year).toFixed(3)}h</td>
                  <td className="px-4 py-3 text-sm text-on-surface-variant">{t.is_paid ? 'Yes' : 'No'}</td>
                  <td className="px-4 py-3 text-sm text-on-surface-variant">{t.allows_half_day ? 'Yes' : 'No'}</td>
                  <td className="px-4 py-3 text-sm text-on-surface-variant">{t.requires_attachment ? 'Required' : 'Optional'}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${t.is_active ? 'bg-green-50 text-green-700 border-green-200' : 'bg-gray-50 text-gray-500 border-gray-200'}`}>
                      {t.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-right">
                    <button
                      onClick={() => setModal(t)}
                      className="mr-3 text-xs text-primary hover:underline"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleToggleActive(t)}
                      className="text-xs text-on-surface-variant hover:underline"
                    >
                      {t.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
