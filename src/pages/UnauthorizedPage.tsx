import { useNavigate } from 'react-router-dom'

export default function UnauthorizedPage() {
  const navigate = useNavigate()
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface px-4 text-center">
      <span className="material-symbols-outlined text-error mb-4 text-6xl">
        lock
      </span>
      <h1 className="text-2xl font-bold tracking-tight text-on-surface">Access denied</h1>
      <p className="mt-2 text-sm text-on-surface-variant">
        You don't have permission to view this page.
      </p>
      <button
        onClick={() => navigate(-1)}
        className="btn btn-primary mt-6"
      >
        <span className="material-symbols-outlined icon-sm">arrow_back</span>
        Go back
      </button>
    </div>
  )
}
