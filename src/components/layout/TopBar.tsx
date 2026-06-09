import { useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import NotificationBell from '@/components/notifications/NotificationBell'

export default function TopBar() {
  const { user, signOut } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)

  if (!user) return null

  const initials = user.full_name
    .split(' ')
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase()

  return (
    <header className="flex h-[72px] shrink-0 items-center justify-between border-b border-white/40 glass z-10 px-6">
      {/* Mobile brand */}
      <div className="flex items-center gap-3 lg:hidden">
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-secondary shadow-sm">
          <span className="text-[10px] font-black text-white font-display">HR</span>
        </div>
        <span className="text-base font-bold text-on-surface font-display">MyHR</span>
      </div>

      {/* Desktop spacer */}
      <div className="hidden lg:block">
        <h2 className="text-lg font-semibold font-display text-on-surface">Welcome back</h2>
      </div>

      {/* Right actions */}
      <div className="flex items-center gap-4">
        <NotificationBell />

        {/* Avatar menu */}
        <div className="relative">
          <button
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Open user menu"
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-primary/20 to-secondary/20 text-sm font-bold text-primary hover:scale-105 transition-transform duration-200 ring-2 ring-white cursor-pointer shadow-sm"
          >
            {user.avatar_url ? (
              <img
                src={user.avatar_url}
                alt={user.full_name}
                className="h-10 w-10 rounded-full object-cover ring-2 ring-white"
              />
            ) : (
              initials
            )}
          </button>

          {menuOpen && (
            <>
              <div
                className="fixed inset-0 z-10"
                onClick={() => setMenuOpen(false)}
              />
              <div className="absolute right-0 top-12 z-20 w-56 rounded-2xl glass-panel py-2 shadow-xl border border-white/60">
                <div className="border-b border-white/40 px-4 py-3">
                  <p className="truncate text-sm font-bold text-on-surface">{user.full_name}</p>
                  <p className="truncate text-xs font-medium text-primary">{user.email}</p>
                </div>
                <div role="menu" className="p-2">
                  <button
                    onClick={signOut}
                    role="menuitem"
                    aria-label="Sign out"
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-on-surface-variant hover:bg-white hover:text-error transition-all duration-200 cursor-pointer"
                  >
                    <span className="material-symbols-outlined icon-md">logout</span>
                    Sign out
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
