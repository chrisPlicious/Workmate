import { NavLink } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { roleAtLeast } from '@/types'

interface BottomNavItem {
  label: string
  icon: string
  to: string
}

function getNavItems(role: string): BottomNavItem[] {
  const base: BottomNavItem[] = [
    { label: 'Home', icon: 'home', to: '/' },
    { label: 'Leave', icon: 'event_available', to: '/leave' },
    { label: 'Ask HR', icon: 'auto_awesome', to: '/ai/chat' },
    { label: 'Clock', icon: 'schedule', to: '/attendance' },
  ]
  if (roleAtLeast(role as never, 'manager')) {
    return [
      base[0],
      { label: 'Approvals', icon: 'check_circle', to: '/leave/approvals' },
      base[2],
      base[3],
      { label: 'More', icon: 'more_horiz', to: '/employee/dashboard' },
    ]
  }
  return [...base, { label: 'More', icon: 'more_horiz', to: '/notifications' }]
}

export default function BottomNav() {
  const { user } = useAuth()
  if (!user) return null

  const items = getNavItems(user.role)

  return (
    <nav aria-label="Mobile navigation" className="flex h-16 shrink-0 items-center border-t border-outline-variant bg-white px-1 safe-area-pb">
      {items.map((item) => (
        <NavLink
          key={item.label}
          to={item.to}
          end={item.to === '/'}
          aria-label={item.label}
          className={({ isActive }) =>
            [
              'flex flex-1 flex-col items-center justify-center gap-0.5 py-1 rounded-lg transition-colors',
              isActive ? 'text-primary' : 'text-on-surface-variant',
            ].join(' ')
          }
        >
          {({ isActive }) => (
            <>
              <span
                className={[
                  'material-symbols-outlined icon-sm',
                  isActive ? 'icon-filled' : '',
                ].join(' ')}
              >
                {item.icon}
              </span>
              <span className="text-[10px] font-medium">{item.label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}
