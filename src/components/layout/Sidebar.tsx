import { useState, useEffect } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { ROLE_LABELS, roleAtLeast } from '@/types'
import type { UserRole } from '@/types'

interface NavItem {
  label: string
  icon: string
  to: string
  minRole: UserRole
}

interface NavGroup {
  kind: 'group'
  label: string
  icon: string
  minRole: UserRole
  items: NavItem[]
}

interface NavFlat extends NavItem {
  kind: 'item'
}

type NavEntry = NavFlat | NavGroup

const NAV_STRUCTURE: NavEntry[] = [
  { kind: 'item', label: 'Dashboard', icon: 'home', to: '/', minRole: 'employee' },
  { kind: 'item', label: 'Directory', icon: 'people', to: '/directory', minRole: 'employee' },
  { kind: 'item', label: 'Calendar', icon: 'calendar_month', to: '/calendar', minRole: 'employee' },
  { kind: 'item', label: 'Notifications', icon: 'notifications', to: '/notifications', minRole: 'employee' },
  { kind: 'item', label: 'AI Assistant', icon: 'auto_awesome', to: '/ai/chat', minRole: 'employee' },
  {
    kind: 'group',
    label: 'Leave',
    icon: 'event_available',
    minRole: 'employee',
    items: [
      { label: 'My Leave', icon: 'event_available', to: '/leave', minRole: 'employee' },
      { label: 'Leave Approvals', icon: 'check_circle', to: '/leave/approvals', minRole: 'manager' },
      { label: 'Leave Types', icon: 'event_note', to: '/hr-admin/leave-types', minRole: 'hr_admin' },
      { label: 'Leave Credits', icon: 'card_giftcard', to: '/hr-admin/leave-credits', minRole: 'hr_admin' },
      { label: 'Leave Report', icon: 'bar_chart', to: '/hr-admin/leave-report', minRole: 'hr_admin' },
    ],
  },
  {
    kind: 'group',
    label: 'Attendance',
    icon: 'schedule',
    minRole: 'employee',
    items: [
      { label: 'My Attendance', icon: 'schedule', to: '/attendance', minRole: 'employee' },
      { label: 'Team Attendance', icon: 'groups', to: '/attendance/team', minRole: 'manager' },
      { label: 'Attendance Report', icon: 'summarize', to: '/hr-admin/attendance-report', minRole: 'hr_admin' },
    ],
  },
  { kind: 'item', label: 'Onboarding', icon: 'person_add', to: '/onboarding', minRole: 'employee' },
  {
    kind: 'group',
    label: 'HR Admin',
    icon: 'admin_panel_settings',
    minRole: 'hr_admin',
    items: [
      { label: 'HR Dashboard', icon: 'dashboard', to: '/hr-admin/dashboard', minRole: 'hr_admin' },
      { label: 'Announcements', icon: 'campaign', to: '/hr-admin/announcements', minRole: 'hr_admin' },
      { label: 'Onboarding Mgmt', icon: 'fact_check', to: '/hr-admin/onboarding', minRole: 'hr_admin' },
      { label: 'Knowledge Base', icon: 'library_books', to: '/hr-admin/knowledge-base', minRole: 'hr_admin' },
      { label: 'Bulk Import', icon: 'group_add', to: '/hr-admin/bulk-import', minRole: 'hr_admin' },
    ],
  },
  { kind: 'item', label: 'Audit Logs', icon: 'security', to: '/super-admin/dashboard', minRole: 'super_admin' },
]

function isChildActive(items: NavItem[], pathname: string) {
  return items.some(
    (item) => pathname === item.to || (item.to !== '/' && pathname.startsWith(item.to)),
  )
}

export default function Sidebar() {
  const { user, signOut } = useAuth()
  const location = useLocation()

  const [openGroups, setOpenGroups] = useState<Set<string>>(() => {
    const open = new Set<string>()
    NAV_STRUCTURE.forEach((entry) => {
      if (entry.kind === 'group' && isChildActive(entry.items, location.pathname)) {
        open.add(entry.label)
      }
    })
    return open
  })

  useEffect(() => {
    NAV_STRUCTURE.forEach((entry) => {
      if (entry.kind === 'group' && isChildActive(entry.items, location.pathname)) {
        setOpenGroups((prev) => new Set(prev).add(entry.label))
      }
    })
  }, [location.pathname])

  const toggleGroup = (label: string) => {
    setOpenGroups((prev) => {
      const next = new Set(prev)
      if (next.has(label)) next.delete(label)
      else next.add(label)
      return next
    })
  }

  if (!user) return null

  const initials = user.full_name
    .split(' ')
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase()

  const visibleEntries = NAV_STRUCTURE.filter((entry) => {
    if (!roleAtLeast(user.role, entry.minRole)) return false
    if (entry.kind === 'group') {
      return entry.items.some((item) => roleAtLeast(user.role, item.minRole))
    }
    return true
  })

  return (
    <aside className="flex w-[240px] shrink-0 flex-col bg-white border-r border-outline z-20 shadow-xs">
      {/* Brand */}
      <div className="flex items-center gap-3 border-b border-outline px-5 py-5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center">
          <img src={`${import.meta.env.BASE_URL}logo.png`} alt="Workmate" className="h-9 w-9 object-contain" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-base font-bold text-on-surface font-display tracking-tight">Workmate</p>
          <p className="truncate text-xs font-medium text-primary">Enterprise</p>
        </div>
      </div>

      {/* Nav */}
      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto py-4">
        <div className="px-6 mb-2 text-xs font-bold uppercase tracking-wider text-on-surface-variant">
          Menu
        </div>

        {visibleEntries.map((entry) => {
          if (entry.kind === 'item') {
            return (
              <NavLink
                key={entry.label}
                to={entry.to}
                end={entry.to === '/'}
                className={({ isActive }) =>
                  [
                    'flex items-center gap-3 px-3 py-2.5 mx-3 mb-1 rounded-lg text-sm font-medium transition-all duration-150 cursor-pointer border-l-2',
                    isActive
                      ? 'bg-primary-50 text-primary border-primary'
                      : 'text-on-surface-variant hover:bg-surface-low hover:text-on-surface border-transparent',
                  ].join(' ')
                }
              >
                <span className="material-symbols-outlined icon-md">{entry.icon}</span>
                <span className="truncate">{entry.label}</span>
              </NavLink>
            )
          }

          const isOpen = openGroups.has(entry.label)
          const visibleItems = entry.items.filter((item) => roleAtLeast(user.role, item.minRole))
          const hasActiveChild = isChildActive(visibleItems, location.pathname)

          return (
            <div key={entry.label} className="mb-1">
              <button
                onClick={() => toggleGroup(entry.label)}
                aria-expanded={isOpen}
                className={[
                  'flex items-center gap-3 px-3 py-2.5 mx-3 rounded-lg text-sm font-medium transition-all duration-150 cursor-pointer border-l-2',
                  'w-[calc(100%-24px)]',
                  hasActiveChild
                    ? 'text-primary bg-primary-50 border-primary'
                    : 'text-on-surface-variant hover:bg-surface-low hover:text-on-surface border-transparent',
                ].join(' ')}
              >
                <span className="material-symbols-outlined icon-md">{entry.icon}</span>
                <span className="flex-1 truncate text-left">{entry.label}</span>
                <span
                  className={[
                    'material-symbols-outlined icon-sm transition-transform duration-200',
                    isOpen ? 'rotate-180' : '',
                  ].join(' ')}
                >
                  expand_more
                </span>
              </button>

              {isOpen && (
                <div className="ml-6 mt-0.5 mb-1 border-l border-outline pl-1">
                  {visibleItems.map((item) => (
                    <NavLink
                      key={item.label}
                      to={item.to}
                      end={item.to === '/'}
                      className={({ isActive }) =>
                        [
                          'flex items-center gap-2.5 px-3 py-2 mx-1 mb-0.5 rounded-lg text-sm font-medium transition-all duration-150 cursor-pointer',
                          isActive
                            ? 'bg-primary-50 text-primary'
                            : 'text-on-surface-variant hover:bg-surface-low hover:text-on-surface',
                        ].join(' ')
                      }
                    >
                      <span className="material-symbols-outlined icon-sm">{item.icon}</span>
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </nav>

      {/* User footer */}
      <div className="border-t border-outline p-4">
        <div className="mb-3 flex items-center gap-3">
          {user.avatar_url ? (
            <img
              src={user.avatar_url}
              alt={user.full_name}
              className="h-9 w-9 rounded-full object-cover ring-2 ring-outline"
            />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-50 text-xs font-bold text-primary ring-2 ring-outline">
              {initials}
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-on-surface">{user.full_name}</p>
            <p className="truncate text-xs font-medium text-primary">{ROLE_LABELS[user.role]}</p>
          </div>
        </div>
        <button
          onClick={signOut}
          aria-label="Sign out"
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-outline bg-white px-3 py-2 text-sm font-medium text-on-surface-variant hover:bg-surface-low hover:text-error transition-all duration-150 cursor-pointer"
        >
          <span className="material-symbols-outlined icon-sm">logout</span>
          Sign out
        </button>
      </div>
    </aside>
  )
}
