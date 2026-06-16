import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { roleAtLeast } from '@/types'
import type { CalendarEvent, CalendarEventType } from '@/types'
import {
  listCalendarEvents,
  createCalendarEvent,
  updateCalendarEvent,
  deleteCalendarEvent,
} from '@/lib/calendar'

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

const DAY_LABELS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

const EVENT_BG: Record<CalendarEventType, string> = {
  legal_holiday: 'bg-pink-500 text-white',
  special_holiday: 'bg-amber-400 text-white',
  corporate_event: 'bg-blue-300 text-white',
  payday: 'bg-yellow-100 text-yellow-800',
}

const EVENT_DOT: Record<CalendarEventType, string> = {
  legal_holiday: 'bg-pink-500',
  special_holiday: 'bg-amber-400',
  corporate_event: 'bg-blue-300',
  payday: 'bg-yellow-400',
}

const EVENT_LABEL: Record<CalendarEventType, string> = {
  legal_holiday: 'Legal Holiday',
  special_holiday: 'Special Holiday',
  corporate_event: 'Corporate Event',
  payday: 'Payday',
}

const TYPE_ORDER: CalendarEventType[] = [
  'legal_holiday', 'special_holiday', 'corporate_event', 'payday',
]

function primaryEvent(events: CalendarEvent[]): CalendarEvent | null {
  if (events.length === 0) return null
  return events.slice().sort(
    (a, b) => TYPE_ORDER.indexOf(a.event_type) - TYPE_ORDER.indexOf(b.event_type),
  )[0]
}

function pad2(n: number) {
  return String(n).padStart(2, '0')
}

function toDateStr(year: number, month: number, day: number) {
  return `${year}-${pad2(month + 1)}-${pad2(day)}`
}

type EventsByDate = Record<string, CalendarEvent[]>

// ─── View Modal (read-only) ───────────────────────────────────────────────────

interface ViewState {
  open: boolean
  events: CalendarEvent[]
  date: string
}

const EMPTY_VIEW: ViewState = { open: false, events: [], date: '' }

function EventViewModal({ state, onClose }: { state: ViewState; onClose: () => void }) {
  if (!state.open || state.events.length === 0) return null
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="bg-surface rounded-2xl shadow-xl w-full max-w-sm mx-4 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-on-surface">{state.date}</h2>
          <button onClick={onClose} className="text-outline hover:text-on-surface transition-colors cursor-pointer">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>
        <div className="space-y-3">
          {state.events.map((e) => (
            <div key={e.id} className="flex items-start gap-3">
              <span className={`mt-1 w-2.5 h-2.5 rounded-full shrink-0 ${EVENT_DOT[e.event_type]}`} />
              <div>
                <p className="text-sm font-semibold text-on-surface">
                  {e.name}
                  {e.is_tentative && (
                    <span className="ml-1.5 text-xs font-normal text-outline">(tentative)</span>
                  )}
                </p>
                <p className="text-xs text-on-surface-variant">{EVENT_LABEL[e.event_type]}</p>
                {e.description && (
                  <p className="text-xs text-on-surface-variant mt-0.5">{e.description}</p>
                )}
              </div>
            </div>
          ))}
        </div>
        <button
          onClick={onClose}
          className="mt-5 w-full px-4 py-2 text-sm font-medium text-on-surface-variant rounded-xl hover:bg-black/5 transition-colors cursor-pointer"
        >
          Close
        </button>
      </div>
    </div>
  )
}

// ─── Edit Modal ───────────────────────────────────────────────────────────────

interface ModalState {
  open: boolean
  event: CalendarEvent | null
  date: string
}

const EMPTY_MODAL: ModalState = { open: false, event: null, date: '' }

interface ModalProps {
  state: ModalState
  onClose: () => void
  onSave: (event: CalendarEvent) => void
  onDelete: (id: string) => void
}

function EventModal({ state, onClose, onSave, onDelete }: ModalProps) {
  const [form, setForm] = useState({
    holiday_date: '',
    name: '',
    event_type: 'legal_holiday' as CalendarEventType,
    description: '',
    is_tentative: false,
    is_recurring: false,
  })
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (state.open) {
      setError(null)
      setConfirmDelete(false)
      if (state.event) {
        setForm({
          holiday_date: state.event.holiday_date,
          name: state.event.name,
          event_type: state.event.event_type,
          description: state.event.description ?? '',
          is_tentative: state.event.is_tentative,
          is_recurring: state.event.is_recurring,
        })
      } else {
        setForm({
          holiday_date: state.date,
          name: '',
          event_type: 'legal_holiday',
          description: '',
          is_tentative: false,
          is_recurring: false,
        })
      }
    }
  }, [state])

  async function handleSave() {
    if (!form.holiday_date || !form.name.trim()) {
      setError('Date and name are required.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const payload = {
        holiday_date: form.holiday_date,
        name: form.name.trim(),
        event_type: form.event_type,
        description: form.description.trim() || null,
        is_tentative: form.is_tentative,
        is_recurring: form.is_recurring,
      }
      const saved = state.event
        ? await updateCalendarEvent(state.event.id, payload)
        : await createCalendarEvent(payload)
      onSave(saved)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!state.event) return
    setDeleting(true)
    setError(null)
    try {
      await deleteCalendarEvent(state.event.id)
      onDelete(state.event.id)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Delete failed.')
      setDeleting(false)
    }
  }

  if (!state.open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="bg-surface rounded-2xl shadow-xl w-full max-w-md mx-4 p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-on-surface">
            {state.event ? 'Edit Event' : 'Add Event'}
          </h2>
          <button onClick={onClose} className="text-outline hover:text-on-surface transition-colors cursor-pointer">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-on-surface-variant mb-1">Date</label>
            <input
              type="date"
              value={form.holiday_date}
              onChange={(e) => setForm((f) => ({ ...f, holiday_date: e.target.value }))}
              className="w-full rounded-xl border border-outline/30 bg-surface px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-on-surface-variant mb-1">Name</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Christmas Party"
              className="w-full rounded-xl border border-outline/30 bg-surface px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-on-surface-variant mb-1">Event Type</label>
            <select
              value={form.event_type}
              onChange={(e) => setForm((f) => ({ ...f, event_type: e.target.value as CalendarEventType }))}
              className="w-full rounded-xl border border-outline/30 bg-surface px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
            >
              {TYPE_ORDER.map((t) => (
                <option key={t} value={t}>{EVENT_LABEL[t]}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-on-surface-variant mb-1">Description (optional)</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              rows={2}
              placeholder="Additional notes..."
              className="w-full rounded-xl border border-outline/30 bg-surface px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none"
            />
          </div>

          <div className="flex gap-6">
            <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
              <input
                type="checkbox"
                checked={form.is_tentative}
                onChange={(e) => setForm((f) => ({ ...f, is_tentative: e.target.checked }))}
                className="rounded accent-primary"
              />
              <span className="text-on-surface-variant">Tentative</span>
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
              <input
                type="checkbox"
                checked={form.is_recurring}
                onChange={(e) => setForm((f) => ({ ...f, is_recurring: e.target.checked }))}
                className="rounded accent-primary"
              />
              <span className="text-on-surface-variant">Recurring</span>
            </label>
          </div>

          {error && (
            <p className="text-xs text-error bg-error/10 rounded-lg px-3 py-2">{error}</p>
          )}
        </div>

        <div className="mt-6 flex items-center justify-between gap-3">
          <div>
            {state.event && !confirmDelete && (
              <button
                onClick={() => setConfirmDelete(true)}
                className="flex items-center gap-1.5 text-sm text-error hover:bg-error/10 px-3 py-2 rounded-xl transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-base">delete</span>
                Delete
              </button>
            )}
            {state.event && confirmDelete && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-error font-medium">Confirm delete?</span>
                <button
                  onClick={handleDelete}
                  disabled={deleting}
                  className="text-xs text-error font-semibold px-2 py-1 rounded-lg hover:bg-error/10 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {deleting ? 'Deleting…' : 'Yes'}
                </button>
                <button
                  onClick={() => setConfirmDelete(false)}
                  className="text-xs text-on-surface-variant px-2 py-1 rounded-lg hover:bg-black/5 transition-colors cursor-pointer"
                >
                  No
                </button>
              </div>
            )}
          </div>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-on-surface-variant rounded-xl hover:bg-black/5 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-white bg-primary rounded-xl hover:bg-primary/90 transition-colors cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Mini Calendar ────────────────────────────────────────────────────────────

interface MiniCalendarProps {
  year: number
  month: number // 0-based
  eventsByDate: EventsByDate
  canEdit: boolean
  onDayClick: (dateStr: string, events: CalendarEvent[]) => void
}

function MiniCalendar({ year, month, eventsByDate, canEdit, onDayClick }: MiniCalendarProps) {
  const firstDay = new Date(year, month, 1).getDay() // 0=Sun
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const today = new Date().toISOString().slice(0, 10)

  const cells: (number | null)[] = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ]

  return (
    <div className="bg-white/60 rounded-2xl p-3 shadow-sm">
      <h3 className="text-sm font-bold text-on-surface text-center mb-2">
        {MONTHS[month]}
      </h3>

      <div className="grid grid-cols-7 gap-0.5 mb-1">
        {DAY_LABELS.map((d, i) => (
          <div
            key={d}
            className={[
              'text-center text-[10px] font-semibold py-0.5',
              i === 0 ? 'text-red-500' : i === 6 ? 'text-blue-500' : 'text-on-surface-variant',
            ].join(' ')}
          >
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-0.5">
        {cells.map((day, idx) => {
          if (day === null) {
            return <div key={`empty-${idx}`} />
          }

          const col = idx % 7
          const isSun = col === 0
          const isSat = col === 6
          const dateStr = toDateStr(year, month, day)
          const events = eventsByDate[dateStr] ?? []
          const primary = primaryEvent(events)
          const isToday = dateStr === today

          const uniqueTypes = [...new Set(events.map((e) => e.event_type))]
          const dotTypes = uniqueTypes.filter((t) => t !== primary?.event_type)

          const viewableEvents = events.filter((e) => e.event_type !== 'payday')
          const tooltipText = viewableEvents.length > 0
            ? viewableEvents.map((e) => `${e.name}${e.is_tentative ? ' (tentative)' : ''}`).join(' | ')
            : undefined

          const dayTextColor = !primary
            ? isSun ? 'text-red-500' : isSat ? 'text-blue-500' : 'text-on-surface'
            : ''

          const isClickable = canEdit || viewableEvents.length > 0

          return (
            <div
              key={dateStr}
              className="flex flex-col items-center"
            >
              <button
                title={tooltipText}
                onClick={() => {
                  if (isClickable) onDayClick(dateStr, events)
                }}
                className={[
                  'w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-medium transition-all',
                  primary ? EVENT_BG[primary.event_type] : '',
                  !primary ? dayTextColor : '',
                  isToday && !primary ? 'ring-2 ring-primary ring-offset-1' : '',
                  isClickable ? 'cursor-pointer hover:opacity-80' : 'cursor-default',
                ].join(' ')}
              >
                {day}
              </button>
              {dotTypes.length > 0 && (
                <div className="flex gap-0.5 mt-0.5">
                  {dotTypes.map((t) => (
                    <span key={t} className={`w-1 h-1 rounded-full ${EVENT_DOT[t]}`} />
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ─── Legend ───────────────────────────────────────────────────────────────────

function Legend() {
  return (
    <div className="flex flex-wrap gap-4 justify-center mt-6">
      {TYPE_ORDER.map((t) => (
        <div key={t} className="flex items-center gap-1.5">
          <span className={`w-3 h-3 rounded-full ${EVENT_DOT[t]}`} />
          <span className="text-xs text-on-surface-variant">{EVENT_LABEL[t]}</span>
        </div>
      ))}
      <div className="flex items-center gap-1.5">
        <span className="w-3 h-3 rounded-full border-2 border-primary" />
        <span className="text-xs text-on-surface-variant">Today</span>
      </div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function CalendarPage() {
  const { user } = useAuth()
  const [year, setYear] = useState(new Date().getFullYear())
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState<ModalState>(EMPTY_MODAL)
  const [view, setView] = useState<ViewState>(EMPTY_VIEW)

  const canEdit = !!user && roleAtLeast(user.role, 'hr_admin')

  const load = useCallback(async (y: number) => {
    setLoading(true)
    try {
      const data = await listCalendarEvents(y)
      setEvents(data)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load(year)
  }, [year, load])

  const eventsByDate = events.reduce<EventsByDate>((acc, e) => {
    if (!acc[e.holiday_date]) acc[e.holiday_date] = []
    acc[e.holiday_date].push(e)
    return acc
  }, {})

  function handleDayClick(dateStr: string, dayEvents: CalendarEvent[]) {
    if (canEdit) {
      if (dayEvents.length === 1) {
        setModal({ open: true, event: dayEvents[0], date: dateStr })
      } else if (dayEvents.length === 0) {
        setModal({ open: true, event: null, date: dateStr })
      } else {
        setModal({ open: true, event: null, date: dateStr })
      }
    } else {
      const viewable = dayEvents.filter((e) => e.event_type !== 'payday')
      if (viewable.length > 0) {
        setView({ open: true, events: viewable, date: dateStr })
      }
    }
  }

  function handleSaved(saved: CalendarEvent) {
    setEvents((prev) => {
      const without = prev.filter((e) => e.id !== saved.id)
      return [...without, saved].sort((a, b) =>
        a.holiday_date.localeCompare(b.holiday_date),
      )
    })
    setModal(EMPTY_MODAL)
  }

  function handleDeleted(id: string) {
    setEvents((prev) => prev.filter((e) => e.id !== id))
    setModal(EMPTY_MODAL)
  }

  return (
    <div className="flex-1 overflow-scroll p-4 sm:p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-on-surface font-display">Company Calendar</h1>
          <p className="text-sm text-on-surface-variant mt-0.5">N-PAX {year} Schedule</p>
        </div>
        <div className="flex items-center gap-3">
          {/* Year nav */}
          <div className="flex items-center gap-1 bg-white/60 rounded-xl px-2 py-1 shadow-sm">
            <button
              onClick={() => setYear((y) => y - 1)}
              className="p-1 rounded-lg hover:bg-black/5 transition-colors cursor-pointer text-on-surface-variant"
            >
              <span className="material-symbols-outlined text-base">chevron_left</span>
            </button>
            <span className="text-sm font-bold text-on-surface px-2 min-w-[3rem] text-center">
              {year}
            </span>
            <button
              onClick={() => setYear((y) => y + 1)}
              className="p-1 rounded-lg hover:bg-black/5 transition-colors cursor-pointer text-on-surface-variant"
            >
              <span className="material-symbols-outlined text-base">chevron_right</span>
            </button>
          </div>

          {canEdit && (
            <button
              onClick={() => setModal({ open: true, event: null, date: new Date().toISOString().slice(0, 10) })}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-white text-sm font-semibold rounded-xl hover:bg-primary/90 transition-colors cursor-pointer shadow-sm"
            >
              <span className="material-symbols-outlined text-base">add</span>
              Add Event
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-24">
          <span className="material-symbols-outlined animate-spin text-primary text-4xl">
            progress_activity
          </span>
        </div>
      ) : (
        <>
          {/* 12-month grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
            {Array.from({ length: 12 }, (_, m) => (
              <MiniCalendar
                key={m}
                year={year}
                month={m}
                eventsByDate={eventsByDate}
                canEdit={canEdit}
                onDayClick={handleDayClick}
              />
            ))}
          </div>

          <Legend />
        </>
      )}

      <EventModal
        state={modal}
        onClose={() => setModal(EMPTY_MODAL)}
        onSave={handleSaved}
        onDelete={handleDeleted}
      />
      <EventViewModal
        state={view}
        onClose={() => setView(EMPTY_VIEW)}
      />
    </div>
  )
}
