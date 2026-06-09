import { useNavigate } from 'react-router-dom'

export default function UnauthorizedPage() {
  const navigate = useNavigate()
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface px-4 text-center">
      <span className="material-symbols-outlined text-red-400 mb-4" style={{ fontSize: 64 }}>
        lock
      </span>
      <h1 className="text-2xl font-bold text-on-surface">Access denied</h1>
      <p className="mt-2 text-sm text-on-surface-variant">
        You don't have permission to view this page.
      </p>
      <button
        onClick={() => navigate(-1)}
        className="mt-6 flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-700 transition-colors"
      >
        <span className="material-symbols-outlined icon-sm">arrow_back</span>
        Go back
      </button>
    </div>
  )
}
