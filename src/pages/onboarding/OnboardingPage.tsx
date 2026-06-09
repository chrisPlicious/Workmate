import { useEffect, useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import {
  getMyOnboardingProgress,
  completeOnboardingTask,
  uncompleteOnboardingTask,
} from '@/lib/onboarding'
import type { OnboardingProgressWithTask } from '@/types'

export default function OnboardingPage() {
  const { user } = useAuth()
  const [items, setItems] = useState<OnboardingProgressWithTask[]>([])
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [saving, setSaving] = useState<Set<string>>(new Set())

  useEffect(() => {
    load()
  }, [])

  async function load() {
    setLoading(true)
    try {
      const data = await getMyOnboardingProgress()
      // Sort by task order_index
      data.sort((a, b) => a.task.order_index - b.task.order_index)
      setItems(data)
    } finally {
      setLoading(false)
    }
  }

  function toggleExpand(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) { next.delete(id) } else { next.add(id) }
      return next
    })
  }

  async function handleToggleComplete(item: OnboardingProgressWithTask) {
    setSaving((prev) => new Set(prev).add(item.id))
    try {
      if (item.is_complete) {
        await uncompleteOnboardingTask(item.id)
      } else {
        await completeOnboardingTask(item.id)
      }
      setItems((prev) =>
        prev.map((x) =>
          x.id === item.id
            ? { ...x, is_complete: !x.is_complete, completed_at: !x.is_complete ? new Date().toISOString() : null }
            : x,
        ),
      )
    } finally {
      setSaving((prev) => {
        const next = new Set(prev)
        next.delete(item.id)
        return next
      })
    }
  }

  const total = items.length
  const done = items.filter((i) => i.is_complete).length
  const pct = total > 0 ? Math.round((done / total) * 100) : 0

  return (
    <div className="space-y-6">
      <div className="mb-2 text-center md:text-left">
        <h1 className="text-2xl font-bold text-on-surface">
          Welcome aboard, {user?.full_name?.split(' ')[0] ?? 'there'}!
        </h1>
        <p className="mt-1 text-base text-on-surface-variant">
          Let's get you set up. Complete these tasks to finish your onboarding.
        </p>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <span className="material-symbols-outlined animate-spin text-4xl text-primary">
            progress_activity
          </span>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-outline-variant bg-white p-12 text-center">
          <span className="material-symbols-outlined text-4xl text-on-surface-variant">
            fact_check
          </span>
          <p className="mt-2 text-sm text-on-surface-variant">No onboarding tasks assigned yet.</p>
        </div>
      ) : (
        <>
          {/* Progress card */}
          <div className="rounded-xl border border-outline-variant bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-end justify-between">
              <div>
                <h2 className="text-lg font-semibold text-on-surface">Your Progress</h2>
                <p className="text-sm text-on-surface-variant">
                  {done} of {total} tasks completed
                </p>
              </div>
              <span className="text-2xl font-bold text-primary">{pct}%</span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-surface-low">
              <div
                className="h-3 rounded-full bg-primary transition-all duration-500 ease-out"
                style={{ width: `${pct}%` }}
                role="progressbar"
                aria-valuenow={pct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Onboarding completion progress"
              />
            </div>
          </div>

          {/* Task list */}
          <div className="flex flex-col gap-3">
            {items.map((item) => {
              const isExpanded = expanded.has(item.id)
              const isSaving = saving.has(item.id)
              return (
                <div
                  key={item.id}
                  className={`rounded-lg border border-outline-variant bg-white p-4 transition-colors ${
                    item.is_complete ? 'opacity-80' : ''
                  }`}
                >
                  <div
                    className="flex cursor-pointer items-center justify-between"
                    onClick={() => toggleExpand(item.id)}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={item.is_complete}
                        disabled={isSaving}
                        onChange={() => handleToggleComplete(item)}
                        onClick={(e) => e.stopPropagation()}
                        aria-label={`Mark "${item.task.title}" as ${item.is_complete ? 'incomplete' : 'complete'}`}
                        className="h-5 w-5 cursor-pointer rounded border-2 border-outline-variant accent-primary disabled:opacity-50"
                      />
                      <div className="flex flex-col">
                        <span
                          className={`text-sm font-medium ${
                            item.is_complete
                              ? 'text-on-surface-variant line-through'
                              : 'text-on-surface'
                          }`}
                        >
                          {item.task.title}
                          {item.task.is_required && (
                            <span className="ml-2 rounded-full bg-red-100 px-1.5 py-0.5 text-[10px] font-semibold text-red-600">
                              Required
                            </span>
                          )}
                        </span>
                        {item.task.category && (
                          <span className="text-xs text-on-surface-variant">{item.task.category}</span>
                        )}
                      </div>
                    </div>
                    <span
                      className={`material-symbols-outlined text-on-surface-variant transition-transform duration-300 ${
                        isExpanded ? 'rotate-180' : ''
                      }`}
                    >
                      expand_more
                    </span>
                  </div>

                  {/* Expandable description */}
                  {isExpanded && item.task.description && (
                    <div className="mt-4 text-sm text-on-surface-variant">
                      {item.task.description}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
