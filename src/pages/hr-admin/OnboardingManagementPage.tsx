import { useEffect, useState } from 'react'
import {
  listOnboardingTasks,
  createOnboardingTask,
  updateOnboardingTask,
  deleteOnboardingTask,
  getEmployeesOnboardingStatus,
  assignTasksToEmployee,
  getEmployeeTaskDetails,
} from '@/lib/onboarding'
import type { OnboardingTask, EmployeeOnboardingStatus, OnboardingProgressWithTask } from '@/types'

type Tab = 'tasks' | 'progress'

interface TaskFormState {
  title: string
  description: string
  category: string
  order_index: number
  is_required: boolean
}

const EMPTY_FORM: TaskFormState = {
  title: '',
  description: '',
  category: '',
  order_index: 0,
  is_required: false,
}

export default function OnboardingManagementPage() {
  const [tab, setTab] = useState<Tab>('tasks')
  const [tasks, setTasks] = useState<OnboardingTask[]>([])
  const [employees, setEmployees] = useState<EmployeeOnboardingStatus[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [form, setForm] = useState<TaskFormState>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [assigning, setAssigning] = useState<string | null>(null)
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set())
  const [taskCache, setTaskCache] = useState<Map<string, OnboardingProgressWithTask[]>>(new Map())
  const [loadingTasks, setLoadingTasks] = useState<Set<string>>(new Set())

  useEffect(() => {
    loadAll()
  }, [])

  async function loadAll() {
    setLoading(true)
    try {
      const [t, e] = await Promise.all([listOnboardingTasks(), getEmployeesOnboardingStatus()])
      setTasks(t)
      setEmployees(e)
    } finally {
      setLoading(false)
    }
  }

  function openCreate() {
    setEditId(null)
    setForm({ ...EMPTY_FORM, order_index: tasks.length })
    setShowForm(true)
  }

  function openEdit(task: OnboardingTask) {
    setEditId(task.id)
    setForm({
      title: task.title,
      description: task.description ?? '',
      category: task.category ?? '',
      order_index: task.order_index,
      is_required: task.is_required,
    })
    setShowForm(true)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim() || null,
        category: form.category.trim() || null,
        order_index: form.order_index,
        is_required: form.is_required,
      }
      if (editId) {
        await updateOnboardingTask(editId, payload)
      } else {
        await createOnboardingTask(payload)
      }
      setShowForm(false)
      setEditId(null)
      setForm(EMPTY_FORM)
      await loadAll()
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this task? All employee progress for this task will be removed.')) return
    await deleteOnboardingTask(id)
    await loadAll()
  }

  async function toggleEmployee(userId: string) {
    if (expandedIds.has(userId)) {
      setExpandedIds((prev) => { const s = new Set(prev); s.delete(userId); return s })
      return
    }
    if (!taskCache.has(userId)) {
      setLoadingTasks((prev) => new Set(prev).add(userId))
      try {
        const details = await getEmployeeTaskDetails(userId)
        setTaskCache((prev) => new Map(prev).set(userId, details))
      } finally {
        setLoadingTasks((prev) => { const s = new Set(prev); s.delete(userId); return s })
      }
    }
    setExpandedIds((prev) => new Set(prev).add(userId))
  }

  async function handleAssign(userId: string) {
    setAssigning(userId)
    try {
      await assignTasksToEmployee(userId)
      await loadAll()
    } finally {
      setAssigning(null)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-on-surface">Onboarding Management</h1>
        {tab === 'tasks' && (
          <button
            onClick={openCreate}
            className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:opacity-90 transition-opacity"
          >
            <span className="material-symbols-outlined text-base">add</span>
            New Task
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 rounded-lg border border-outline-variant bg-surface-low p-1">
        {(['tasks', 'progress'] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 rounded-md py-1.5 text-sm font-medium transition-colors capitalize ${
              tab === t
                ? 'bg-white text-primary shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            {t === 'tasks' ? 'Task Templates' : 'Employee Progress'}
          </button>
        ))}
      </div>

      {/* New/Edit Task Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-outline-variant bg-white p-5 space-y-3"
        >
          <h2 className="font-semibold text-on-surface">
            {editId ? 'Edit Task' : 'New Onboarding Task'}
          </h2>
          <div className="space-y-2">
            <label htmlFor="task-title" className="block text-sm font-medium text-on-surface">
              Title <span className="text-red-500">*</span>
            </label>
            <input
              id="task-title"
              required
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              className="w-full rounded-lg border border-outline-variant px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              placeholder="e.g. Sign Employment Contract"
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="task-description" className="block text-sm font-medium text-on-surface">
              Description
            </label>
            <textarea
              id="task-description"
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              rows={3}
              className="w-full rounded-lg border border-outline-variant px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              placeholder="Instructions for this task…"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <label htmlFor="task-category" className="block text-sm font-medium text-on-surface">
                Category
              </label>
              <input
                id="task-category"
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                className="w-full rounded-lg border border-outline-variant px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                placeholder="e.g. Legal, IT, HR"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="task-order" className="block text-sm font-medium text-on-surface">
                Order
              </label>
              <input
                id="task-order"
                type="number"
                min={0}
                value={form.order_index}
                onChange={(e) => setForm((p) => ({ ...p, order_index: parseInt(e.target.value) || 0 }))}
                className="w-full rounded-lg border border-outline-variant px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_required}
              onChange={(e) => setForm((p) => ({ ...p, is_required: e.target.checked }))}
              className="h-4 w-4 accent-primary"
            />
            <span className="text-sm text-on-surface">Required task</span>
          </label>
          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {saving ? 'Saving…' : editId ? 'Save Changes' : 'Create Task'}
            </button>
            <button
              type="button"
              onClick={() => { setShowForm(false); setEditId(null) }}
              className="rounded-lg border border-outline-variant px-4 py-2 text-sm text-on-surface-variant hover:bg-surface-low transition-colors"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="flex justify-center py-16">
          <span className="material-symbols-outlined animate-spin text-4xl text-primary">
            progress_activity
          </span>
        </div>
      ) : tab === 'tasks' ? (
        tasks.length === 0 ? (
          <div className="rounded-xl border border-outline-variant bg-white p-12 text-center">
            <span className="material-symbols-outlined text-4xl text-on-surface-variant">fact_check</span>
            <p className="mt-2 text-sm text-on-surface-variant">No task templates yet. Create one to get started.</p>
          </div>
        ) : (
          <div className="rounded-xl border border-outline-variant bg-white divide-y divide-outline-variant">
            {tasks.map((task) => (
              <div key={task.id} className="flex items-start justify-between gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-on-surface">{task.title}</span>
                    {task.is_required && (
                      <span className="rounded-full bg-red-100 px-1.5 py-0.5 text-[10px] font-semibold text-red-600">
                        Required
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-on-surface-variant">
                    {task.category && <span>{task.category}</span>}
                    <span>Order: {task.order_index}</span>
                  </div>
                  {task.description && (
                    <p className="mt-1 text-xs text-on-surface-variant line-clamp-2">{task.description}</p>
                  )}
                </div>
                <div className="flex shrink-0 gap-1">
                  <button
                    onClick={() => openEdit(task)}
                    className="rounded-lg p-1.5 text-on-surface-variant hover:bg-surface-low transition-colors"
                    aria-label="Edit task"
                  >
                    <span className="material-symbols-outlined text-base">edit</span>
                  </button>
                  <button
                    onClick={() => handleDelete(task.id)}
                    className="rounded-lg p-1.5 text-red-500 hover:bg-red-50 transition-colors"
                    aria-label="Delete task"
                  >
                    <span className="material-symbols-outlined text-base">delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        // Employee progress tab
        employees.length === 0 ? (
          <div className="rounded-xl border border-outline-variant bg-white p-12 text-center">
            <span className="material-symbols-outlined text-4xl text-on-surface-variant">people</span>
            <p className="mt-2 text-sm text-on-surface-variant">No onboarding data yet.</p>
          </div>
        ) : (
          <div className="rounded-xl border border-outline-variant bg-white divide-y divide-outline-variant">
            {employees.map((emp) => {
              const isExpanded = expandedIds.has(emp.user_id)
              const isLoadingTasks = loadingTasks.has(emp.user_id)
              const empTasks = taskCache.get(emp.user_id) ?? []
              return (
                <div key={emp.user_id} className="divide-y divide-outline-variant">
                  {/* Summary row */}
                  <div className="flex items-center gap-3 p-4">
                    <button
                      onClick={() => toggleEmployee(emp.user_id)}
                      className="shrink-0 rounded-md p-1 text-on-surface-variant hover:bg-surface-low transition-colors"
                      aria-label={isExpanded ? 'Collapse tasks' : 'Expand tasks'}
                    >
                      {isLoadingTasks ? (
                        <span className="material-symbols-outlined animate-spin text-base">progress_activity</span>
                      ) : (
                        <span
                          className={`material-symbols-outlined text-base transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                        >
                          expand_more
                        </span>
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-on-surface">{emp.full_name}</p>
                      <p className="text-xs text-on-surface-variant">{emp.email}</p>
                      <div className="mt-2 flex items-center gap-2">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-low">
                          <div
                            className="h-2 rounded-full bg-primary transition-all"
                            style={{ width: `${emp.completion_pct}%` }}
                          />
                        </div>
                        <span className="shrink-0 text-xs font-medium text-on-surface-variant">
                          {emp.completed_tasks}/{emp.total_tasks} ({emp.completion_pct}%)
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => handleAssign(emp.user_id)}
                      disabled={assigning === emp.user_id}
                      className="shrink-0 rounded-lg border border-outline-variant px-3 py-1.5 text-xs text-on-surface-variant hover:bg-surface-low transition-colors disabled:opacity-50"
                      title="Re-assign all current tasks to this employee"
                    >
                      {assigning === emp.user_id ? 'Assigning…' : 'Re-assign'}
                    </button>
                  </div>
                  {/* Task list */}
                  {isExpanded && (
                    <div className="bg-surface-low px-4 py-2 space-y-1">
                      {empTasks.length === 0 ? (
                        <p className="py-2 text-xs text-on-surface-variant">No tasks assigned.</p>
                      ) : (
                        empTasks.map((p) => (
                          <div key={p.id} className="flex items-start gap-3 rounded-lg px-2 py-1.5">
                            <span
                              className={`material-symbols-outlined text-base shrink-0 mt-0.5 ${
                                p.is_complete ? 'text-green-500' : 'text-on-surface-variant'
                              }`}
                            >
                              {p.is_complete ? 'check_circle' : 'radio_button_unchecked'}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`text-xs font-medium ${
                                    p.is_complete ? 'text-on-surface-variant line-through' : 'text-on-surface'
                                  }`}
                                >
                                  {p.task.title}
                                </span>
                                {p.task.is_required && (
                                  <span className="rounded-full bg-red-100 px-1.5 py-0.5 text-[10px] font-semibold text-red-600">
                                    Required
                                  </span>
                                )}
                                {p.task.category && (
                                  <span className="rounded-full bg-surface-low border border-outline-variant px-1.5 py-0.5 text-[10px] text-on-surface-variant">
                                    {p.task.category}
                                  </span>
                                )}
                              </div>
                              {p.is_complete && p.completed_at && (
                                <p className="text-[10px] text-on-surface-variant">
                                  Completed {new Date(p.completed_at).toLocaleDateString()}
                                </p>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )
      )}
    </div>
  )
}
