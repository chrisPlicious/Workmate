import type { ReactNode } from 'react'

interface EmptyStateProps {
  icon: string
  heading: string
  subtext?: string
  action?: ReactNode
  className?: string
}

export default function EmptyState({ icon, heading, subtext, action, className }: EmptyStateProps) {
  return (
    <div className={['flex flex-col items-center justify-center gap-3 py-10 text-center', className].filter(Boolean).join(' ')}>
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-low">
        <span className="material-symbols-outlined icon-lg text-on-surface-variant">{icon}</span>
      </div>
      <div className="space-y-1">
        <p className="text-sm font-semibold text-on-surface">{heading}</p>
        {subtext && <p className="text-xs text-on-surface-variant">{subtext}</p>}
      </div>
      {action && <div className="mt-1">{action}</div>}
    </div>
  )
}
