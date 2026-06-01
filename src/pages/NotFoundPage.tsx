import { useNavigate } from 'react-router-dom'

export default function NotFoundPage() {
  const navigate = useNavigate()
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface px-4 text-center">
      <span className="material-symbols-outlined text-outline mb-4" style={{ fontSize: 64 }}>
        search_off
      </span>
      <h1 className="text-2xl font-bold text-on-surface">Page not found</h1>
      <p className="mt-2 text-sm text-on-surface-variant">
        The page you're looking for doesn't exist.
      </p>
      <button
        onClick={() => navigate('/', { replace: true })}
        className="mt-6 flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-700 transition-colors"
      >
        <span className="material-symbols-outlined icon-sm">home</span>
        Go home
      </button>
    </div>
  )
}
