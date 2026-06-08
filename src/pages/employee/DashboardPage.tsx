import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'

function QuickActionCard({
  icon,
  label,
  sublabel,
  description,
  onClick,
}: {
  icon: string
  label: string
  sublabel?: string
  description: string
  onClick?: () => void
}) {
  return (
    <button
      onClick={onClick}
      className="flex flex-col gap-3 rounded-xl border border-outline-variant bg-white p-4 text-left hover:border-primary/40 hover:shadow-sm transition-all"
    >
      <span className="material-symbols-outlined text-primary icon-lg">{icon}</span>
      {sublabel && <p className="text-xs font-medium text-on-surface-variant">{sublabel}</p>}
      <div>
        <p className="text-sm font-semibold text-on-surface">{label}</p>
        <p className="mt-0.5 text-xs text-on-surface-variant">{description}</p>
      </div>
    </button>
  )
}

export default function EmployeeDashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const firstName = user?.full_name.split(' ')[0] ?? ''

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div>
        <h1 className="text-xl font-bold text-on-surface">
          {greeting}, {firstName}
        </h1>
        <p className="mt-1 text-sm text-on-surface-variant">
          {new Date().toLocaleDateString('en-PH', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })}
        </p>
      </div>

      {/* Quick actions */}
      <div>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
          Quick actions
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <QuickActionCard
            icon="schedule"
            label="Clock in"
            sublabel="Record attendance"
            description="Clock in or out for today."
            onClick={() => navigate('/attendance')}
          />
          <QuickActionCard
            icon="event_available"
            label="Apply leave"
            sublabel="Balance: —"
            description="Request time off or sick leave."
            onClick={() => navigate('/leave/apply')}
          />
          <QuickActionCard
            icon="receipt_long"
            label="View payslip"
            sublabel="Latest"
            description="Access your salary details."
          />
          <QuickActionCard
            icon="auto_awesome"
            label="Ask HR"
            sublabel="AI powered"
            description="Instant answers to policy questions."
            onClick={() => navigate('/ai/chat')}
          />
        </div>
      </div>

      {/* Phase placeholder */}
      <div className="rounded-xl border border-dashed border-outline-variant bg-surface-low p-6 text-center">
        <span className="material-symbols-outlined text-outline icon-lg mb-2">construction</span>
        <p className="text-sm font-medium text-on-surface-variant">
          More features coming in Phase 3–10
        </p>
        <p className="mt-1 text-xs text-outline">
          Leave management, attendance, payslips, AI assistant, and more.
        </p>
      </div>
    </div>
  )
}
