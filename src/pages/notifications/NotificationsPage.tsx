import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/lib/notifications'
import { useNotifications } from '@/contexts/NotificationsContext'
import type { Notification } from '@/types'
import EmptyState from '@/components/ui/EmptyState'
import Skeleton from '@/components/ui/Skeleton'

const TYPE_ICONS: Record<string, string> = {
  leave: 'event_available',
  payslip: 'payments',
  announcement: 'campaign',
  birthday: 'cake',
  system: 'info',
}

function getNotificationLink(n: Notification): string | null {
  if (n.type === 'leave') {
    const action = (n.metadata as Record<string, string> | null)?.action
    if (
      action === 'submitted' ||
      action === 'pending_checker1' ||
      action === 'pending_checker2' ||
      action === 'pending_approver'
    ) return '/leave/approvals'
    return '/leave'
  }
  if (n.type === 'payslip' && n.metadata && Boolean((n.metadata as Record<string, unknown>).html_body)) {
    return `/payslip/${n.id}`
  }
  if (n.type === 'announcement') return '/notifications'
  return null
}

function timeAgo(iso: string): string {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000
  if (diff < 60) return 'just now'
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  return `${Math.floor(diff / 86400)}d ago`
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const { resetUnread, decrementUnread } = useNotifications()
  const navigate = useNavigate()

  useEffect(() => {
    load()
  }, [])

  async function load() {
    setLoading(true)
    try {
      setNotifications(await listNotifications())
    } finally {
      setLoading(false)
    }
  }

  async function handleMarkRead(n: Notification) {
    if (n.is_read) return
    await markNotificationRead(n.id)
    setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)))
    decrementUnread()
  }

  async function handleClick(n: Notification) {
    if (!n.is_read) await handleMarkRead(n)
    const link = getNotificationLink(n)
    if (link) navigate(link)
  }

  async function handleMarkAllRead() {
    await markAllNotificationsRead()
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })))
    resetUnread()
  }

  const unreadCount = notifications.filter((n) => !n.is_read).length

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-on-surface">Notifications</h1>
          {unreadCount > 0 && (
            <p className="text-sm text-on-surface-variant">{unreadCount} unread</p>
          )}
        </div>
        {unreadCount > 0 && (
          <button onClick={handleMarkAllRead} className="text-sm text-primary hover:underline">
            Mark all as read
          </button>
        )}
      </div>

      {loading ? (
        <div className="card p-4 space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex gap-3">
              <Skeleton className="h-8 w-8 rounded-full shrink-0" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3 w-2/3" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <div className="card p-12">
          <EmptyState icon="notifications_none" heading="No notifications yet" subtext="You're all caught up." />
        </div>
      ) : (
        <div className="divide-y divide-outline rounded-xl border border-outline bg-white">
          {notifications.map((n) => (
            <div
              key={n.id}
              onClick={() => handleClick(n)}
              className={[
                'flex gap-3 p-4 transition-colors',
                !n.is_read ? 'bg-primary/5' : '',
                getNotificationLink(n) ? 'cursor-pointer hover:bg-surface-low' : '',
              ].join(' ')}
            >
              <div className="relative mt-0.5 shrink-0">
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full ${
                    !n.is_read ? 'bg-primary/10 text-primary' : 'bg-surface-low text-on-surface-variant'
                  }`}
                >
                  <span className="material-symbols-outlined text-base">
                    {TYPE_ICONS[n.type] ?? 'info'}
                  </span>
                </div>
                {n.type === 'payslip' && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-primary">
                    <span className="material-symbols-outlined text-white" style={{ fontSize: 10 }}>
                      mail
                    </span>
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p
                  className={`text-sm ${
                    !n.is_read ? 'font-semibold text-on-surface' : 'text-on-surface'
                  }`}
                >
                  {n.title}
                </p>
                <p className="mt-0.5 text-sm text-on-surface-variant">{n.body}</p>
                <div className="mt-1 flex items-center gap-3">
                  <p className="text-xs text-on-surface-variant">{timeAgo(n.created_at)}</p>
                  {getNotificationLink(n) && (
                    <span className="text-xs font-medium text-primary">
                      {n.type === 'leave' ? 'View leave →' : n.type === 'payslip' ? 'View payslip →' : 'View →'}
                    </span>
                  )}
                </div>
              </div>
              {!n.is_read && (
                <button
                  onClick={() => handleMarkRead(n)}
                  className="shrink-0 self-start text-xs text-primary hover:underline"
                >
                  Mark read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
