import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { roleAtLeast } from '@/types'

interface BottomNavItem {
  label: string
  icon: string
  to: string
}

interface DrawerSection {
  label: string
  items: Array<{ label: string; icon: string; to: string; minRole?: string }>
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
      { label: 'More', icon: 'menu', to: '' },
    ]
  }
  return [...base, { label: 'More', icon: 'menu', to: '' }]
}

const DRAWER_SECTIONS: DrawerSection[] = [
  {
    label: 'General',
    items: [
      { label: 'Directory', icon: 'people', to: '/directory' },
      { label: 'Onboarding', icon: 'person_add', to: '/onboarding' },
    ],
  },
  {
    label: 'Leave',
    items: [
      { label: 'My Leave', icon: 'event_available', to: '/leave' },
      { label: 'Approvals', icon: 'check_circle', to: '/leave/approvals', minRole: 'manager' },
      { label: 'Leave Types', icon: 'event_note', to: '/hr-admin/leave-types', minRole: 'hr_admin' },
      { label: 'Leave Credits', icon: 'card_giftcard', to: '/hr-admin/leave-credits', minRole: 'hr_admin' },
      { label: 'Leave Report', icon: 'bar_chart', to: '/hr-admin/leave-report', minRole: 'hr_admin' },
    ],
  },
  {
    label: 'Attendance',
    items: [
      { label: 'My Attendance', icon: 'schedule', to: '/attendance' },
      { label: 'Team Attendance', icon: 'groups', to: '/attendance/team', minRole: 'manager' },
      { label: 'Attendance Report', icon: 'summarize', to: '/hr-admin/attendance-report', minRole: 'hr_admin' },
    ],
  },
  {
    label: 'HR Admin',
    items: [
      { label: 'HR Dashboard', icon: 'dashboard', to: '/hr-admin/dashboard', minRole: 'hr_admin' },
      { label: 'Announcements', icon: 'campaign', to: '/hr-admin/announcements', minRole: 'hr_admin' },
      { label: 'Onboarding Mgmt', icon: 'fact_check', to: '/hr-admin/onboarding', minRole: 'hr_admin' },
      { label: 'Knowledge Base', icon: 'library_books', to: '/hr-admin/knowledge-base', minRole: 'hr_admin' },
      { label: 'Bulk Import', icon: 'group_add', to: '/hr-admin/bulk-import', minRole: 'hr_admin' },
      { label: 'Audit Logs', icon: 'security', to: '/super-admin/dashboard', minRole: 'super_admin' },
    ],
  },
]

export default function BottomNav() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [drawerOpen, setDrawerOpen] = useState(false)

  if (!user) return null

  const items = getNavItems(user.role)

  const visibleSections = DRAWER_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter(
      (item) => !item.minRole || roleAtLeast(user.role as never, item.minRole as never),
    ),
  })).filter((section) => section.items.length > 0)

  function handleDrawerNav(to: string) {
    setDrawerOpen(false)
    navigate(to)
  }

  return (
    <>
      <nav aria-label="Mobile navigation" className="flex h-16 shrink-0 items-center border-t border-outline-variant bg-white px-1 safe-area-pb">
        {items.map((item) =>
          item.to ? (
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
                  <span className={['material-symbols-outlined icon-sm', isActive ? 'icon-filled' : ''].join(' ')}>
                    {item.icon}
                  </span>
                  <span className="text-[10px] font-medium">{item.label}</span>
                </>
              )}
            </NavLink>
          ) : (
            <button
              key={item.label}
              aria-label="More options"
              onClick={() => setDrawerOpen(true)}
              className="flex flex-1 flex-col items-center justify-center gap-0.5 py-1 rounded-lg transition-colors text-on-surface-variant"
            >
              <span className="material-symbols-outlined icon-sm">{item.icon}</span>
              <span className="text-[10px] font-medium">{item.label}</span>
            </button>
          )
        )}
      </nav>

      {/* Backdrop — z-[55] so it sits above ChatWidget FAB (z-50) */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-[55] bg-black/40"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Slide-up drawer — z-[60] above backdrop and FAB */}
      <div
        role="dialog"
        aria-label="More navigation options"
        className={[
          'fixed bottom-0 left-0 right-0 z-[60] rounded-t-2xl bg-white shadow-2xl transition-transform duration-300 max-h-[80vh] overflow-y-auto',
          drawerOpen ? 'translate-y-0' : 'translate-y-full',
        ].join(' ')}
      >
        {/* Handle */}
        <div className="sticky top-0 bg-white flex justify-center pt-3 pb-1 z-10">
          <div className="h-1 w-10 rounded-full bg-outline-variant" />
        </div>

        <div className="px-4 pb-2">
          {visibleSections.map((section) => (
            <div key={section.label} className="mb-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-outline-variant mb-2 px-1">
                {section.label}
              </p>
              <div className="grid grid-cols-3 gap-2">
                {section.items.map((item) => (
                  <button
                    key={item.label}
                    onClick={() => handleDrawerNav(item.to)}
                    className="flex flex-col items-center gap-1.5 rounded-xl p-3 text-on-surface-variant hover:bg-surface-low active:bg-surface-low transition-colors"
                  >
                    <span className="material-symbols-outlined text-xl">{item.icon}</span>
                    <span className="text-[11px] font-medium text-center leading-tight">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="pb-6" />
      </div>
    </>
  )
}
