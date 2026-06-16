import { useState, useEffect, useRef } from 'react'
import { listLeaveTypes, getAllBalancesForYear, upsertLeaveBalance } from '@/lib/leave'
import { listAllActiveUsers } from '@/lib/directory'
import type { LeaveType, LeaveBalanceWithType } from '@/types'
import type { UserWithRelations } from '@/lib/directory'

export default function LeaveCreditsPage() {
  const currentYear = new Date().getFullYear()
  const [year, setYear] = useState(currentYear)
  const [leaveTypes, setLeaveTypes] = useState<LeaveType[]>([])
  const [users, setUsers] = useState<UserWithRelations[]>([])
  const [balances, setBalances] = useState<LeaveBalanceWithType[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editingCell, setEditingCell] = useState<{ userId: string; typeId: string; value: string } | null>(null)
  const [savingCell, setSavingCell] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  async function load() {
    setLoading(true)
    setError(null)
    try {
      const [types, us, bals] = await Promise.all([
        listLeaveTypes(true),
        listAllActiveUsers(),
        getAllBalancesForYear(year),
      ])
      setLeaveTypes(types)
      setUsers(us)
      setBalances(bals)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [year])

  useEffect(() => {
    if (editingCell) inputRef.current?.select()
  }, [editingCell])

  const balanceMap = new Map<string, LeaveBalanceWithType>()
  balances.forEach((b) => balanceMap.set(`${b.user_id}_${b.leave_type_id}`, b))

  function startEdit(userId: string, typeId: string) {
    const bal = balanceMap.get(`${userId}_${typeId}`)
    setEditingCell({ userId, typeId, value: bal ? String(bal.entitled_hours) : '' })
  }

  async function commitEdit() {
    if (!editingCell) return
    const hours = parseFloat(editingCell.value)
    if (isNaN(hours) || hours < 0) {
      setEditingCell(null)
      return
    }
    const key = `${editingCell.userId}_${editingCell.typeId}`
    const captured = { ...editingCell }
    setSavingCell(key)
    setEditingCell(null)
    try {
      await upsertLeaveBalance(captured.userId, captured.typeId, year, hours)
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed')
    } finally {
      setSavingCell(null)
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
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-on-surface">Leave Credits</h1>
          <p className="text-sm text-on-surface-variant">Set leave entitlements per employee. Click any cell to edit.</p>
        </div>
        <div className="flex items-center gap-1 self-start sm:self-auto">
          <button
            onClick={() => setYear((y) => y - 1)}
            className="rounded-lg p-2 text-on-surface-variant hover:bg-surface-low transition-colors"
          >
            <span className="material-symbols-outlined icon-sm">chevron_left</span>
          </button>
          <span className="min-w-[52px] text-center text-sm font-semibold text-on-surface">{year}</span>
          <button
            onClick={() => setYear((y) => y + 1)}
            className="rounded-lg p-2 text-on-surface-variant hover:bg-surface-low transition-colors"
          >
            <span className="material-symbols-outlined icon-sm">chevron_right</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-error-container bg-error-container/30 px-4 py-3 text-sm text-error">
          {error}
        </div>
      )}

      {users.length === 0 ? (
        <div className="rounded-xl border border-dashed border-outline-variant p-8 text-center">
          <p className="text-sm text-on-surface-variant">No active employees found.</p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-outline-variant bg-white">
            <table className="min-w-full divide-y divide-outline-variant">
              <thead className="bg-surface-low">
                <tr>
                  <th className="sticky left-0 bg-surface-low px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-on-surface-variant min-w-[200px]">
                    Employee
                  </th>
                  {leaveTypes.map((t) => (
                    <th key={t.id} className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-on-surface-variant min-w-[150px]">
                      {t.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-surface-low/50 transition-colors">
                    <td className="sticky left-0 bg-white px-4 py-3">
                      <div className="flex items-center gap-2">
                        {u.avatar_url ? (
                          <img src={u.avatar_url} alt="" className="h-7 w-7 rounded-full object-cover flex-shrink-0" />
                        ) : (
                          <div className="h-7 w-7 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                            <span className="text-[10px] font-semibold text-primary">
                              {u.full_name.charAt(0).toUpperCase()}
                            </span>
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-on-surface truncate">{u.full_name}</p>
                          <p className="text-xs text-on-surface-variant truncate">{u.department?.name ?? ''}</p>
                        </div>
                      </div>
                    </td>

                    {leaveTypes.map((t) => {
                      const key = `${u.id}_${t.id}`
                      const bal = balanceMap.get(key)
                      const isSaving = savingCell === key
                      const isEditing = editingCell?.userId === u.id && editingCell?.typeId === t.id
                      const rem = bal ? bal.entitled_hours - bal.used_hours - bal.pending_hours : null

                      return (
                        <td key={t.id} className="px-3 py-2 text-center">
                          {isEditing ? (
                            <input
                              ref={inputRef}
                              type="number"
                              step="0.001"
                              min="0"
                              value={editingCell.value}
                              onChange={(e) =>
                                setEditingCell((prev) => prev ? { ...prev, value: e.target.value } : null)
                              }
                              onBlur={commitEdit}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') commitEdit()
                                if (e.key === 'Escape') setEditingCell(null)
                              }}
                              className="w-24 rounded-lg border border-primary px-2 py-1.5 text-center text-sm focus:outline-none focus:ring-1 focus:ring-primary"
                            />
                          ) : (
                            <button
                              onClick={() => startEdit(u.id, t.id)}
                              disabled={isSaving}
                              className="w-full rounded-lg px-2 py-1.5 hover:bg-primary/5 transition-colors group disabled:opacity-50 text-center"
                            >
                              <div className="flex items-center justify-center gap-1">
                                <span className={`text-sm font-semibold ${bal ? 'text-on-surface' : 'text-outline'}`}>
                                  {isSaving ? '…' : bal ? `${Number(bal.entitled_hours).toFixed(3)}h` : '—'}
                                </span>
                                {!isSaving && (
                                  <span className="material-symbols-outlined text-[11px] text-on-surface-variant opacity-0 group-hover:opacity-100 transition-opacity">
                                    edit
                                  </span>
                                )}
                              </div>
                              {bal && (
                                <div className="mt-0.5 flex items-center justify-center gap-2 text-[10px] text-on-surface-variant">
                                  <span>U:{Number(bal.used_hours).toFixed(0)}</span>
                                  <span>P:{Number(bal.pending_hours).toFixed(0)}</span>
                                  <span className="font-medium text-primary">
                                    B:{rem !== null ? Number(rem).toFixed(0) : '?'}
                                  </span>
                                </div>
                              )}
                            </button>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-on-surface-variant">
            U = Used · P = Pending · B = Balance (hours). Click any cell to set or update entitled hours.
          </p>
        </>
      )}
    </div>
  )
}
