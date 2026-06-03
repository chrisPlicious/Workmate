import { NavLink } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { ROLE_LABELS, roleAtLeast } from '@/types'
import type { UserRole } from '@/types'

interface NavItem {
  label: string
  icon: string
  to: string
  minRole: UserRole
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', icon: 'home', to: '/', minRole: 'employee' },
  { label: 'Directory', icon: 'people', to: '/directory', minRole: 'employee' },
  { label: 'Leave', icon: 'event_available', to: '/leave', minRole: 'employee' },
  { label: 'Attendance', icon: 'schedule', to: '/attendance', minRole: 'employee' },
  { label: 'Notifications', icon: 'notifications', to: '/notifications', minRole: 'employee' },
  { label: 'Payslips', icon: 'payments', to: '/notifications', minRole: 'employee' },
  { label: 'Onboarding', icon: 'person_add', to: '/onboarding', minRole: 'employee' },
  { label: 'AI Assistant', icon: 'auto_awesome', to: '/employee/dashboard', minRole: 'employee' },
  { label: 'Leave Approvals', icon: 'check_circle', to: '/leave/approvals', minRole: 'manager' },
  { label: 'Team Attendance', icon: 'groups', to: '/attendance/team', minRole: 'manager' },
  { label: 'Leave Types', icon: 'event_note', to: '/hr-admin/leave-types', minRole: 'hr_admin' },
  { label: 'Attendance Report', icon: 'summarize', to: '/hr-admin/attendance-report', minRole: 'hr_admin' },
  { label: 'Leave Report', icon: 'event_note', to: '/hr-admin/leave-report', minRole: 'hr_admin' },
  { label: 'HR Dashboard', icon: 'dashboard', to: '/hr-admin/dashboard', minRole: 'hr_admin' },
  { label: 'Announcements', icon: 'campaign', to: '/hr-admin/announcements', minRole: 'hr_admin' },
  { label: 'Onboarding Mgmt', icon: 'fact_check', to: '/hr-admin/onboarding', minRole: 'hr_admin' },
  { label: 'Knowledge Base', icon: 'library_books', to: '/hr-admin/knowledge-base', minRole: 'hr_admin' },
  { label: 'Audit Logs', icon: 'security', to: '/super-admin/dashboard', minRole: 'super_admin' },
]

export default function Sidebar() {
  const { user, signOut } = useAuth()

  if (!user) return null

  const initials = user.full_name
    .split(' ')
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase()

  return (
    <aside className="flex w-[200px] shrink-0 flex-col border-r border-outline-variant bg-white">
      {/* Brand */}
      <div className="flex items-center gap-3 border-b border-outline-variant px-4 py-4">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary">
          <span className="text-xs font-black text-white">HR</span>
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-on-surface">MyHR</p>
          <p className="truncate text-[11px] text-on-surface-variant">Enterprise HR</p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-2">
        {NAV_ITEMS.filter((item) => roleAtLeast(user.role, item.minRole)).map((item) => (
          <NavLink
            key={item.label}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              [
                'flex items-center gap-3 px-3 py-2 mx-2 rounded-lg text-sm transition-colors',
                isActive
                  ? 'bg-primary/10 text-primary font-medium'
                  : 'text-on-surface-variant hover:bg-surface-low hover:text-on-surface',
              ].join(' ')
            }
          >
            <span className="material-symbols-outlined icon-sm">{item.icon}</span>
            <span className="truncate">{item.label}</span>
          </NavLink>
        ))}
      </nav>

      {/* User footer */}
      <div className="border-t border-outline-variant p-3">
        <div className="mb-2 flex items-center gap-2">
          {user.avatar_url ? (
            <img
              src={user.avatar_url}
              alt={user.full_name}
              className="h-7 w-7 rounded-full object-cover"
            />
          ) : (
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/20 text-[11px] font-bold text-primary">
              {initials}
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-on-surface">{user.full_name}</p>
            <p className="truncate text-[10px] text-on-surface-variant">
              {ROLE_LABELS[user.role]}
            </p>
          </div>
        </div>
        <button
          onClick={signOut}
          className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-on-surface-variant hover:bg-surface-low hover:text-on-surface transition-colors"
        >
          <span className="material-symbols-outlined icon-sm">logout</span>
          Sign out
        </button>
      </div>
    </aside>
  )
}
