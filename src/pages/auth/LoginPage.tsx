import { useState, type FormEvent } from 'react'
import { useNavigate, Navigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { ROLE_LABELS } from '@/types'
import type { UserRole } from '@/types'

const ROLE_HOME: Record<UserRole, string> = {
  employee: '/employee/dashboard',
  manager: '/manager/dashboard',
  hr_admin: '/hr-admin/dashboard',
  super_admin: '/super-admin/dashboard',
}

export default function LoginPage() {
  const { signIn, session, user } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  if (session && user) {
    return <Navigate to={ROLE_HOME[user.role]} replace />
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    const { error } = await signIn(email.trim(), password)
    if (error) {
      setError('Invalid email or password. Please try again.')
      setLoading(false)
      return
    }
    navigate('/', { replace: true })
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-4 py-12">
      <div className="w-full max-w-sm">
        {/* Card */}
        <div className="rounded-2xl bg-white border border-outline-variant px-8 py-10 shadow-sm">
          {/* Brand */}
          <div className="mb-8 flex flex-col items-center text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary shadow-sm">
              <span className="material-symbols-outlined text-white" style={{ fontSize: 28 }}>
                assured_workload
              </span>
            </div>
            <h1 className="text-xl font-bold text-on-surface">MyHR</h1>
            <p className="mt-1 text-sm text-on-surface-variant">Enterprise Human Resources</p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Email */}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
                Work Email
              </label>
              <div className="relative">
                <span className="material-symbols-outlined icon-sm absolute left-3 top-1/2 -translate-y-1/2 text-outline">
                  mail
                </span>
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full rounded-lg border border-outline-variant bg-surface-low py-2.5 pl-10 pr-4 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-medium text-on-surface-variant">Password</label>
                <button
                  type="button"
                  className="text-xs font-medium text-primary hover:text-primary-700 transition-colors"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <span className="material-symbols-outlined icon-sm absolute left-3 top-1/2 -translate-y-1/2 text-outline">
                  lock
                </span>
                <input
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-outline-variant bg-surface-low py-2.5 pl-10 pr-4 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition"
                />
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className="flex items-center gap-2 rounded-lg bg-red-50 border border-red-200 px-3 py-2.5">
                <span className="material-symbols-outlined icon-sm text-red-500">error</span>
                <p className="text-xs text-red-700">{error}</p>
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-2.5 text-sm font-semibold text-white hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-60 transition-colors"
            >
              {loading ? (
                <span className="material-symbols-outlined icon-sm animate-spin">
                  progress_activity
                </span>
              ) : (
                <>
                  Sign in
                  <span className="material-symbols-outlined icon-sm">arrow_forward</span>
                </>
              )}
            </button>
          </form>

          {/* Legal */}
          <p className="mt-6 text-center text-[11px] text-on-surface-variant">
            By signing in, you agree to our{' '}
            <span className="text-primary cursor-pointer hover:underline">Terms of Service</span>{' '}
            and{' '}
            <span className="text-primary cursor-pointer hover:underline">Privacy Policy</span>.
          </p>
        </div>

        <p className="mt-6 text-center text-[11px] text-outline">
          © {new Date().getFullYear()} MyHR — {ROLE_LABELS.employee} Portal
        </p>
      </div>
    </div>
  )
}
