import { useNavigate } from 'react-router-dom'

export default function NotFoundPage() {
  const navigate = useNavigate()
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface px-4 text-center">
      <span className="material-symbols-outlined text-on-surface-variant mb-4 text-6xl">
        search_off
      </span>
      <h1 className="text-2xl font-bold tracking-tight text-on-surface">Page not found</h1>
      <p className="mt-2 text-sm text-on-surface-variant">
        The page you're looking for doesn't exist.
      </p>
      <button
        onClick={() => navigate('/', { replace: true })}
        className="btn btn-primary mt-6"
      >
        <span className="material-symbols-outlined icon-sm">home</span>
        Go home
      </button>
    </div>
  )
}
