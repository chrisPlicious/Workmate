import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'

export default function TopBar() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)

  if (!user) return null

  const initials = user.full_name
    .split(' ')
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase()

  async function handleSignOut() {
    await signOut()
    navigate('/login', { replace: true })
  }

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-outline-variant bg-white px-4">
      {/* Mobile brand */}
      <div className="flex items-center gap-2 lg:hidden">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary">
          <span className="text-[10px] font-black text-white">HR</span>
        </div>
        <span className="text-sm font-bold text-on-surface">MyHR</span>
      </div>

      {/* Desktop spacer */}
      <div className="hidden lg:block" />

      {/* Right actions */}
      <div className="flex items-center gap-2">
        {/* Notifications placeholder — Phase 5 */}
        <button className="relative flex h-9 w-9 items-center justify-center rounded-full hover:bg-surface-low text-on-surface-variant transition-colors">
          <span className="material-symbols-outlined icon-sm">notifications</span>
        </button>

        {/* Avatar menu */}
        <div className="relative">
          <button
            onClick={() => setMenuOpen((v) => !v)}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/20 text-xs font-bold text-primary hover:bg-primary/30 transition-colors"
          >
            {user.avatar_url ? (
              <img
                src={user.avatar_url}
                alt={user.full_name}
                className="h-8 w-8 rounded-full object-cover"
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
              <div className="absolute right-0 top-10 z-20 w-44 rounded-xl border border-outline-variant bg-white py-1 shadow-lg">
                <div className="border-b border-outline-variant px-3 py-2">
                  <p className="truncate text-xs font-semibold text-on-surface">{user.full_name}</p>
                  <p className="truncate text-[11px] text-on-surface-variant">{user.email}</p>
                </div>
                <button
                  onClick={handleSignOut}
                  className="flex w-full items-center gap-2 px-3 py-2 text-xs text-on-surface-variant hover:bg-surface-low hover:text-on-surface transition-colors"
                >
                  <span className="material-symbols-outlined icon-sm">logout</span>
                  Sign out
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
