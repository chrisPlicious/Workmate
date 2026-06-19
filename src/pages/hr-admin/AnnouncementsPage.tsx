import { useEffect, useState } from 'react'
import { createAnnouncement, listAnnouncements } from '@/lib/announcements'
import type { AnnouncementWithAuthor } from '@/types'

const ROLE_OPTIONS = [
  { value: '', label: 'All employees' },
  { value: 'employee', label: 'Employees only' },
  { value: 'manager', label: 'Managers only' },
  { value: 'hr_admin', label: 'HR Admins only' },
]

export default function AnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<AnnouncementWithAuthor[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [targetRole, setTargetRole] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  useEffect(() => {
    load()
  }, [])

  async function load() {
    setLoading(true)
    try {
      setAnnouncements(await listAnnouncements())
    } finally {
      setLoading(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim() || !body.trim()) return
    setSubmitting(true)
    setError(null)
    try {
      await createAnnouncement({ title: title.trim(), body: body.trim(), target_role: targetRole || null })
      setTitle('')
      setBody('')
      setTargetRole('')
      setShowForm(false)
      setSuccessMsg('Announcement posted successfully.')
      setTimeout(() => setSuccessMsg(null), 5000)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post announcement')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-on-surface">Announcements</h1>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-primary/90"
        >
          <span className="material-symbols-outlined icon-sm">add</span>
          New Announcement
        </button>
      </div>

      {successMsg && (
        <div className="flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-primary">
          <span className="material-symbols-outlined text-base">check_circle</span>
          {successMsg}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-xl border border-outline-variant bg-white p-4"
        >
          <h2 className="text-sm font-semibold text-on-surface">New Announcement</h2>
          {error && (
            <p className="rounded-lg bg-error/10 px-3 py-2 text-sm text-error">{error}</p>
          )}
          <div>
            <label htmlFor="ann-title" className="mb-1 block text-xs font-medium text-on-surface-variant">Title</label>
            <input
              id="ann-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="w-full rounded-lg border border-outline-variant px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div>
            <label htmlFor="ann-body" className="mb-1 block text-xs font-medium text-on-surface-variant">Message</label>
            <textarea
              id="ann-body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              required
              rows={3}
              className="w-full resize-none rounded-lg border border-outline-variant px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div>
            <label htmlFor="ann-role" className="mb-1 block text-xs font-medium text-on-surface-variant">
              Target audience
            </label>
            <select
              id="ann-role"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              className="w-full rounded-lg border border-outline-variant px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            >
              {ROLE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg px-4 py-2 text-sm text-on-surface-variant transition-colors hover:bg-surface-low"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              {submitting ? 'Posting...' : 'Post'}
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
      ) : announcements.length === 0 ? (
        <div className="rounded-xl border border-outline-variant bg-white p-12 text-center">
          <span className="material-symbols-outlined text-4xl text-on-surface-variant">campaign</span>
          <p className="mt-2 text-sm text-on-surface-variant">No announcements yet</p>
        </div>
      ) : (
        <div className="space-y-3">
          {announcements.map((a) => (
            <div key={a.id} className="rounded-xl border border-outline-variant bg-white p-4">
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold text-on-surface">{a.title}</p>
                {a.target_role && (
                  <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium capitalize text-primary">
                    {a.target_role}
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm text-on-surface-variant">{a.body}</p>
              <p className="mt-2 text-xs text-on-surface-variant">
                {a.author?.full_name ?? 'System'} · {new Date(a.published_at).toLocaleDateString()}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
