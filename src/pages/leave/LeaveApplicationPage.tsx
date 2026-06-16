import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  listLeaveTypes,
  getMyBalances,
  listHolidays,
  submitLeaveRequest,
  calculateLeaveHours,
  dateBoundsFor,
} from '@/lib/leave'
import type { LeaveType, LeaveBalanceWithType } from '@/types'

export default function LeaveApplicationPage() {
  const navigate = useNavigate()

  const [leaveTypes, setLeaveTypes] = useState<LeaveType[]>([])
  const [balances, setBalances] = useState<LeaveBalanceWithType[]>([])
  const [holidayDates, setHolidayDates] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [leaveTypeId, setLeaveTypeId] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [startTime, setStartTime] = useState('08:00')
  const [endTime, setEndTime] = useState('17:00')
  const [reason, setReason] = useState('')

  useEffect(() => {
    async function load() {
      try {
        const [types, bals, holidays] = await Promise.all([
          listLeaveTypes(),
          getMyBalances(),
          listHolidays(),
        ])
        setLeaveTypes(types)
        setBalances(bals)
        setHolidayDates(holidays.map((h) => h.holiday_date))
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to load')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const selectedType = leaveTypes.find((t) => t.id === leaveTypeId)
  const selectedBalance = balances.find((b) => b.leave_type_id === leaveTypeId)
  const remainingHours = selectedBalance
    ? selectedBalance.entitled_hours - selectedBalance.used_hours - selectedBalance.pending_hours
    : null

  const direction = selectedType?.date_direction ?? 'any'
  const dateBounds = dateBoundsFor(direction, selectedType?.min_advance_days ?? 0)

  const timeInvalid = endTime <= startTime
  const previewHours =
    startDate && endDate && leaveTypeId && !timeInvalid
      ? calculateLeaveHours(startDate, endDate, startTime, endTime, holidayDates)
      : 0

  const canSubmit = !submitting && !timeInvalid && previewHours > 0

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!leaveTypeId || !startDate || !endDate) return
    if (timeInvalid) {
      setError('End time must be after start time.')
      return
    }
    if (previewHours === 0) {
      setError('No working hours in the selected date range.')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      await submitLeaveRequest({
        leave_type_id: leaveTypeId,
        start_date: startDate,
        end_date: endDate,
        start_time: startTime,
        end_time: endTime,
        reason: reason.trim() || null,
        attachment_url: null,
      })
      navigate('/leave', { state: { submitted: true } })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Submission failed')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center py-16">
        <span className="material-symbols-outlined animate-spin text-primary text-4xl">progress_activity</span>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate('/leave')}
          className="rounded-lg p-1.5 text-on-surface-variant hover:bg-surface-low transition-colors"
        >
          <span className="material-symbols-outlined icon-sm">arrow_back</span>
        </button>
        <div>
          <h1 className="text-xl font-bold text-on-surface">Apply for Leave</h1>
          <p className="text-sm text-on-surface-variant">Save a draft, then endorse it from Leave History to submit for approval.</p>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-error-container bg-error-container/30 px-4 py-3 text-sm text-error">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form */}
        <div className="lg:col-span-8">
          <div className="rounded-xl border border-outline-variant bg-white p-6">
            <form className="flex flex-col gap-5" onSubmit={handleSubmit}>
              {/* Leave Type */}
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium text-on-surface">
                  Leave Type <span className="text-error">*</span>
                </label>
                <div className="relative">
                  <select
                    value={leaveTypeId}
                    onChange={(e) => {
                      setLeaveTypeId(e.target.value)
                    }}
                    required
                    className="w-full appearance-none rounded-lg border border-outline-variant bg-white px-4 py-3 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    <option value="">Select a leave type</option>
                    {leaveTypes.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}{t.is_paid ? '' : ' (Unpaid)'}
                      </option>
                    ))}
                  </select>
                  <span className="material-symbols-outlined pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant">
                    expand_more
                  </span>
                </div>
              </div>

              {/* Date Range */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-medium text-on-surface">
                    Start Date <span className="text-error">*</span>
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value)
                      if (endDate && e.target.value > endDate) setEndDate(e.target.value)
                    }}
                    required
                    min={dateBounds.min}
                    max={dateBounds.max}
                    className="rounded-lg border border-outline-variant bg-white px-4 py-3 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-medium text-on-surface">
                    End Date <span className="text-error">*</span>
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    required
                    min={startDate || dateBounds.min}
                    max={dateBounds.max}
                    className="rounded-lg border border-outline-variant bg-white px-4 py-3 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
              </div>

              {/* Time window */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-medium text-on-surface">
                    Start Time <span className="text-error">*</span>
                  </label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    required
                    className="rounded-lg border border-outline-variant bg-white px-4 py-3 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-medium text-on-surface">
                    End Time <span className="text-error">*</span>
                  </label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    required
                    className="rounded-lg border border-outline-variant bg-white px-4 py-3 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
              </div>

              {/* Validation / hours preview */}
              {timeInvalid ? (
                <div className="rounded-lg border border-error-container bg-error-container/30 px-4 py-3 text-sm text-error">
                  End time must be after start time.
                </div>
              ) : previewHours > 0 ? (
                <div className="rounded-lg bg-primary/5 border border-primary/20 px-4 py-3 flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary icon-sm">schedule</span>
                  <span className="text-sm text-primary font-medium">
                    {previewHours}h will be reserved when you endorse this request
                  </span>
                </div>
              ) : startDate && endDate ? (
                <div className="rounded-lg border border-outline-variant bg-surface-low px-4 py-3 text-sm text-on-surface-variant">
                  No working hours in the selected range.
                </div>
              ) : null}

              {/* Reason */}
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium text-on-surface">
                  Reason / Comments{selectedType?.requires_attachment ? ' *' : ''}
                </label>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={4}
                  placeholder="Provide details for your manager…"
                  className="resize-none rounded-lg border border-outline-variant bg-white px-4 py-3 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 border-t border-outline-variant pt-4">
                <button
                  type="button"
                  onClick={() => navigate('/leave')}
                  className="rounded-lg px-5 py-2.5 text-sm font-medium text-on-surface-variant hover:bg-surface-low transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!canSubmit}
                  className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-on-primary hover:bg-primary-700 transition-colors disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[18px]">save</span>
                  {submitting ? 'Saving…' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Balance sidebar */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          {/* Selected balance highlight */}
          {selectedBalance !== undefined && (
            <div className="rounded-xl bg-primary p-5 text-on-primary relative overflow-hidden">
              <div className="absolute -right-6 -top-6 opacity-10">
                <span className="material-symbols-outlined text-[100px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                  beach_access
                </span>
              </div>
              <p className="text-xs font-semibold uppercase tracking-wider opacity-80 mb-2">
                {selectedType?.name} — Available
              </p>
              <div className="flex items-baseline gap-1">
                <span className="text-3xl font-bold">
                  {remainingHours !== null ? remainingHours.toFixed(3) : '—'}
                </span>
                <span className="text-base opacity-80">hours</span>
              </div>
              {previewHours > 0 && remainingHours !== null && (
                <p className={`mt-3 pt-3 border-t border-on-primary/20 text-xs opacity-90 ${previewHours > remainingHours ? 'text-red-200' : ''}`}>
                  After request: {Math.max(0, remainingHours - previewHours).toFixed(3)}h remaining
                </p>
              )}
            </div>
          )}

          {/* All balances list */}
          {balances.length > 0 && (
            <div className="overflow-hidden rounded-xl border border-outline-variant bg-white">
              <div className="border-b border-outline-variant bg-surface-low px-4 py-3">
                <p className="text-xs font-semibold text-on-surface">Your Allowances</p>
              </div>
              <ul className="divide-y divide-outline-variant">
                {balances.map((b) => {
                  const rem = b.entitled_hours - b.used_hours - b.pending_hours
                  return (
                    <li key={b.id} className="flex items-center justify-between px-4 py-3 hover:bg-surface-low transition-colors">
                      <span className="text-sm text-on-surface">{b.leave_type?.name}</span>
                      <span className="text-sm font-medium text-on-surface">{rem.toFixed(3)}h</span>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
