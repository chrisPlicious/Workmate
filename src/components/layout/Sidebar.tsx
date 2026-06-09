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
  // { label: 'Payslips', icon: 'payments', to: '/notifications', minRole: 'employee' },
  { label: 'Onboarding', icon: 'person_add', to: '/onboarding', minRole: 'employee' },
  { label: 'AI Assistant', icon: 'auto_awesome', to: '/ai/chat', minRole: 'employee' },
  { label: 'Leave Approvals', icon: 'check_circle', to: '/leave/approvals', minRole: 'manager' },
  { label: 'Team Attendance', icon: 'groups', to: '/attendance/team', minRole: 'manager' },
  { label: 'Leave Types', icon: 'event_note', to: '/hr-admin/leave-types', minRole: 'hr_admin' },
  { label: 'Attendance Report', icon: 'summarize', to: '/hr-admin/attendance-report', minRole: 'hr_admin' },
  { label: 'Leave Report', icon: 'event_note', to: '/hr-admin/leave-report', minRole: 'hr_admin' },
  { label: 'HR Dashboard', icon: 'dashboard', to: '/hr-admin/dashboard', minRole: 'hr_admin' },
  { label: 'Announcements', icon: 'campaign', to: '/hr-admin/announcements', minRole: 'hr_admin' },
  { label: 'Onboarding Mgmt', icon: 'fact_check', to: '/hr-admin/onboarding', minRole: 'hr_admin' },
  { label: 'Knowledge Base', icon: 'library_books', to: '/hr-admin/knowledge-base', minRole: 'hr_admin' },
  { label: 'Bulk Import', icon: 'group_add', to: '/hr-admin/bulk-import', minRole: 'hr_admin' },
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
    <aside className="flex w-[240px] shrink-0 flex-col glass z-20 shadow-[4px_0_24px_rgba(0,0,0,0.02)]">
      {/* Brand */}
      <div className="flex items-center gap-3 border-b border-white/30 px-5 py-5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-secondary shadow-sm">
          <span className="text-xs font-black text-white font-display">HR</span>
        </div>
        <div className="min-w-0">
          <p className="truncate text-base font-bold text-on-surface font-display tracking-tight">MyHR</p>
          <p className="truncate text-xs font-medium text-primary">Enterprise</p>
        </div>
      </div>

      {/* Nav */}
      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto py-4">
        <div className="px-3 mb-2 text-[10px] font-bold uppercase tracking-wider text-outline-variant">Menu</div>
        {NAV_ITEMS.filter((item) => roleAtLeast(user.role, item.minRole)).map((item) => (
          <NavLink
            key={item.label}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              [
                'flex items-center gap-3 px-3 py-2.5 mx-3 mb-1 rounded-xl text-sm font-medium transition-all duration-200 cursor-pointer',
                isActive
                  ? 'bg-white shadow-sm text-primary ring-1 ring-white/50'
                  : 'text-on-surface-variant hover:bg-white/40 hover:text-on-surface',
              ].join(' ')
            }
          >
            <span className="material-symbols-outlined icon-md">{item.icon}</span>
            <span className="truncate">{item.label}</span>
          </NavLink>
        ))}
      </nav>

      {/* User footer */}
      <div className="border-t border-white/30 p-4">
        <div className="mb-3 flex items-center gap-3">
          {user.avatar_url ? (
            <img
              src={user.avatar_url}
              alt={user.full_name}
              className="h-9 w-9 rounded-full object-cover ring-2 ring-white"
            />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary/20 to-secondary/20 text-xs font-bold text-primary ring-2 ring-white">
              {initials}
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-on-surface">{user.full_name}</p>
            <p className="truncate text-[11px] font-medium text-primary">
              {ROLE_LABELS[user.role]}
            </p>
          </div>
        </div>
        <button
          onClick={signOut}
          aria-label="Sign out"
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-white/50 px-3 py-2 text-sm font-medium text-on-surface-variant hover:bg-white hover:text-error hover:shadow-sm transition-all duration-200 cursor-pointer"
        >
          <span className="material-symbols-outlined icon-sm">logout</span>
          Sign out
        </button>
      </div>
    </aside>
  )
}
