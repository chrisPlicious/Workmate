import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { useAuth } from './AuthContext'
import { getUnreadCount, subscribeToNotifications } from '@/lib/notifications'
import type { RealtimeChannel } from '@supabase/supabase-js'

interface NotificationsContextValue {
  unreadCount: number
  resetUnread: () => void
  decrementUnread: (by?: number) => void
}

const NotificationsContext = createContext<NotificationsContextValue>({
  unreadCount: 0,
  resetUnread: () => {},
  decrementUnread: () => {},
})

export function NotificationsProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  const [unreadCount, setUnreadCount] = useState(0)
  const channelRef = useRef<RealtimeChannel | null>(null)

  useEffect(() => {
    if (!user) return

    getUnreadCount().then(setUnreadCount)

    channelRef.current = subscribeToNotifications(user.id, () => {
      setUnreadCount((c) => c + 1)
    })

    return () => {
      channelRef.current?.unsubscribe()
    }
  }, [user])

  const resetUnread = useCallback(() => setUnreadCount(0), [])
  const decrementUnread = useCallback((by = 1) => setUnreadCount((c) => Math.max(0, c - by)), [])

  return (
    <NotificationsContext.Provider value={{ unreadCount, resetUnread, decrementUnread }}>
      {children}
    </NotificationsContext.Provider>
  )
}

export function useNotifications() {
  return useContext(NotificationsContext)
}
