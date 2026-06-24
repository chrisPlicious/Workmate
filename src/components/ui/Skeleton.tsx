interface SkeletonProps {
  className?: string
}

export default function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      className={['animate-pulse rounded-lg bg-surface-low', className].filter(Boolean).join(' ')}
      aria-hidden="true"
    />
  )
}
