import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import NotificationBell from '@/components/notifications/NotificationBell'

export default function TopBar() {
  const { user, signOut } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const isHome = location.pathname === '/'

  if (!user) return null

  const initials = user.full_name
    .split(' ')
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase()

  return (
    <header className="flex h-[72px] shrink-0 items-center border-b border-outline bg-white z-10 px-6 shadow-xs">
      {/* Left: back button everywhere except home; mobile home shows brand */}
      <div className="flex items-center gap-3">
        {!isHome ? (
          <button
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-on-surface-variant hover:bg-surface-low transition-colors"
          >
            <span className="material-symbols-outlined icon-md">arrow_back</span>
          </button>
        ) : (
          <div className="flex items-center gap-3 lg:hidden">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary shadow-xs">
              <span className="text-xs font-black text-white font-display">HR</span>
            </div>
            <span className="text-base font-bold text-on-surface font-display">Workmate</span>
          </div>
        )}
      </div>

      {/* Right actions — ml-auto always anchors to right */}
      <div className="ml-auto flex items-center gap-4">
        <NotificationBell />

        {/* Avatar menu */}
        <div className="relative">
          <button
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Open user menu"
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-50 text-sm font-bold text-primary hover:bg-primary-100 transition-colors duration-150 ring-2 ring-outline cursor-pointer"
          >
            {user.avatar_url ? (
              <img
                src={user.avatar_url}
                alt={user.full_name}
                className="h-10 w-10 rounded-full object-cover ring-2 ring-outline"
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
              <div className="absolute right-0 top-12 z-20 w-56 rounded-xl bg-white py-2 shadow-lg border border-outline">
                <div className="border-b border-outline px-4 py-3">
                  <p className="truncate text-sm font-bold text-on-surface">{user.full_name}</p>
                  <p className="truncate text-xs font-medium text-primary">{user.email}</p>
                </div>
                <div role="menu" className="p-2">
                  <button
                    onClick={signOut}
                    role="menuitem"
                    aria-label="Sign out"
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-on-surface-variant hover:bg-surface-low hover:text-error transition-all duration-150 cursor-pointer"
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
