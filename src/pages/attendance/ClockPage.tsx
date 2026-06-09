import { useState, useEffect, useCallback } from 'react'
import {
  getMyTodayLog,
  getMyAttendanceHistory,
  getCompanySettings,
  clockIn,
  clockOut,
  formatTime,
} from '@/lib/attendance'
import type { AttendanceLog, CompanySettings } from '@/types'
import { ATTENDANCE_STATUS_LABELS, ATTENDANCE_STATUS_COLORS } from '@/types'

function StatusBadge({ status }: { status: AttendanceLog['status'] }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${ATTENDANCE_STATUS_COLORS[status]}`}
    >
      {ATTENDANCE_STATUS_LABELS[status]}
    </span>
  )
}

export default function ClockPage() {
  const [settings, setSettings] = useState<CompanySettings | null>(null)
  const [todayLog, setTodayLog] = useState<AttendanceLog | null>(null)
  const [history, setHistory] = useState<AttendanceLog[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [gpsNotice, setGpsNotice] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const [s, t, h] = await Promise.all([
        getCompanySettings(),
        getMyTodayLog(),
        getMyAttendanceHistory(10),
      ])
      setSettings(s)
      setTodayLog(t)
      setHistory(h)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load attendance')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  async function getLocation(): Promise<{ lat: number | null; lng: number | null }> {
    if (!settings?.gps_required) return { lat: null, lng: null }
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        setGpsNotice('Geolocation not supported — clocking in without location.')
        resolve({ lat: null, lng: null })
        return
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setGpsNotice(null)
          resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        },
        () => {
          setGpsNotice('Location permission denied — clocking in without location.')
          resolve({ lat: null, lng: null })
        },
        { timeout: 8000 },
      )
    })
  }

  async function handleClockIn() {
    setBusy(true)
    setError(null)
    try {
      const { lat, lng } = await getLocation()
      await clockIn(lat, lng)
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Clock-in failed')
    } finally {
      setBusy(false)
    }
  }

  async function handleClockOut() {
    if (!confirm('Clock out now?')) return
    setBusy(true)
    setError(null)
    try {
      await clockOut()
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Clock-out failed')
    } finally {
      setBusy(false)
    }
  }

  const tz = settings?.timezone ?? 'Asia/Manila'
  const now = new Date().toLocaleTimeString('en-PH', { timeZone: tz, hour: '2-digit', minute: '2-digit', second: '2-digit' })
  const today = new Date().toLocaleDateString('en-PH', { timeZone: tz, weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })

  const isClockedIn = !!todayLog?.clock_in_at
  const isClockedOut = !!todayLog?.clock_out_at
  const isAbsent = todayLog?.status === 'absent'

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center py-16">
        <span className="material-symbols-outlined animate-spin text-primary text-4xl">progress_activity</span>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-on-surface">Attendance</h1>
        <p className="mt-0.5 text-sm text-on-surface-variant">{today}</p>
      </div>

      {/* Clock card */}
      <div className="rounded-xl border border-outline-variant bg-white p-6 text-center">
        <p className="text-4xl font-bold tabular-nums text-on-surface">{now}</p>
        <p className="mt-1 text-xs text-on-surface-variant">{tz}</p>

        {/* Today status */}
        {todayLog && (
          <div className="mt-4 flex flex-col items-center gap-2">
            <StatusBadge status={todayLog.status} />
            <div className="flex gap-6 text-sm text-on-surface-variant mt-1">
              <span>
                <span className="font-medium text-on-surface">In:</span>{' '}
                {formatTime(todayLog.clock_in_at, tz)}
              </span>
              <span>
                <span className="font-medium text-on-surface">Out:</span>{' '}
                {formatTime(todayLog.clock_out_at, tz)}
              </span>
            </div>
          </div>
        )}

        {/* GPS notice */}
        {gpsNotice && (
          <p className="mt-3 text-xs text-amber-600 bg-amber-50 rounded-lg px-3 py-2">{gpsNotice}</p>
        )}

        {/* Error */}
        {error && (
          <p className="mt-3 text-xs text-error bg-error-container/20 rounded-lg px-3 py-2">{error}</p>
        )}

        {/* Action button */}
        <div className="mt-6">
          {!isClockedIn && !isAbsent && (
            <button
              onClick={handleClockIn}
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-8 py-3 text-base font-semibold text-on-primary hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {busy ? (
                <span className="material-symbols-outlined animate-spin text-[20px]">progress_activity</span>
              ) : (
                <span className="material-symbols-outlined text-[20px]">login</span>
              )}
              {busy ? 'Clocking in…' : 'Clock In'}
            </button>
          )}

          {isClockedIn && !isClockedOut && !isAbsent && (
            <button
              onClick={handleClockOut}
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-xl border border-outline-variant bg-white px-8 py-3 text-base font-semibold text-on-surface hover:bg-surface-low transition-colors disabled:opacity-50"
            >
              {busy ? (
                <span className="material-symbols-outlined animate-spin text-[20px]">progress_activity</span>
              ) : (
                <span className="material-symbols-outlined text-[20px]">logout</span>
              )}
              {busy ? 'Clocking out…' : 'Clock Out'}
            </button>
          )}

          {isClockedIn && isClockedOut && (
            <p className="text-sm text-on-surface-variant">Done for today.</p>
          )}

          {isAbsent && (
            <p className="text-sm text-error">Marked absent for today.</p>
          )}
        </div>

        {/* GPS required notice */}
        {settings?.gps_required && !isClockedIn && (
          <p className="mt-3 text-xs text-on-surface-variant">
            <span className="material-symbols-outlined text-[14px] align-middle">location_on</span>{' '}
            Location will be requested on clock-in.
          </p>
        )}
      </div>

      {/* Cutoff info */}
      {settings && (
        <p className="text-xs text-on-surface-variant">
          Cutoff time: <span className="font-medium text-on-surface">{settings.attendance_cutoff_time}</span> — arrivals after this are marked Late.
        </p>
      )}

      {/* Recent history */}
      <div>
        <h2 className="mb-3 text-sm font-semibold text-on-surface">Recent Attendance</h2>
        {history.length === 0 ? (
          <div className="rounded-xl border border-dashed border-outline-variant bg-surface-low p-8 text-center">
            <span className="material-symbols-outlined text-outline icon-lg mb-2">schedule</span>
            <p className="text-sm text-on-surface-variant">No attendance records yet.</p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-outline-variant bg-white">
            <table className="min-w-full divide-y divide-outline-variant">
              <thead className="bg-surface-low">
                <tr>
                  {['Date', 'Status', 'Clock In', 'Clock Out'].map((h) => (
                    <th
                      key={h}
                      className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-on-surface-variant"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {history.map((row) => (
                  <tr key={row.id} className="hover:bg-surface-low transition-colors">
                    <td className="px-4 py-3 text-sm font-medium text-on-surface whitespace-nowrap">
                      {new Date(row.work_date + 'T00:00:00').toLocaleDateString('en-PH', {
                        weekday: 'short', month: 'short', day: 'numeric',
                      })}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusBadge status={row.status} />
                    </td>
                    <td className="px-4 py-3 text-sm text-on-surface-variant whitespace-nowrap">
                      {formatTime(row.clock_in_at, tz)}
                    </td>
                    <td className="px-4 py-3 text-sm text-on-surface-variant whitespace-nowrap">
                      {formatTime(row.clock_out_at, tz)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
