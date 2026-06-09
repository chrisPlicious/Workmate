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
    <div className="flex min-h-screen items-center justify-center px-4 py-12 relative overflow-hidden">
      {/* Decorative background blur elements */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/20 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob"></div>
      <div className="absolute top-1/3 right-1/4 w-96 h-96 bg-secondary/20 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob animation-delay-2000"></div>
      
      <div className="w-full max-w-sm relative z-10">
        {/* Card */}
        <div className="rounded-[2rem] glass-panel px-8 py-10 shadow-2xl border border-white/60 relative overflow-hidden">
          {/* Subtle light reflection overlay */}
          <div className="absolute top-0 left-0 w-full h-1/2 bg-gradient-to-b from-white/40 to-transparent pointer-events-none rounded-t-[2rem]"></div>

          {/* Brand */}
          <div className="mb-8 flex flex-col items-center text-center relative z-10">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-secondary shadow-lg shadow-primary/30">
              <span className="material-symbols-outlined text-white" style={{ fontSize: 32 }}>
                assured_workload
              </span>
            </div>
            <h1 className="text-2xl font-bold text-on-surface font-display tracking-tight">MyHR</h1>
            <p className="mt-1 text-sm text-primary font-medium">Enterprise Human Resources</p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-5 relative z-10">
            {/* Email */}
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                Work Email
              </label>
              <div className="relative">
                <span className="material-symbols-outlined icon-sm absolute left-3.5 top-1/2 -translate-y-1/2 text-primary">
                  mail
                </span>
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full rounded-xl border border-white/40 bg-white/50 backdrop-blur-sm py-3 pl-11 pr-4 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:bg-white focus:outline-none focus:ring-4 focus:ring-primary/10 transition-all duration-300"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">Password</label>
                <button
                  type="button"
                  className="text-xs font-bold text-primary hover:text-primary-700 transition-colors"
                >
                  Forgot?
                </button>
              </div>
              <div className="relative">
                <span className="material-symbols-outlined icon-sm absolute left-3.5 top-1/2 -translate-y-1/2 text-primary">
                  lock
                </span>
                <input
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-white/40 bg-white/50 backdrop-blur-sm py-3 pl-11 pr-4 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:bg-white focus:outline-none focus:ring-4 focus:ring-primary/10 transition-all duration-300"
                />
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className="flex items-center gap-2 rounded-xl bg-error/10 border border-error/20 px-4 py-3">
                <span className="material-symbols-outlined icon-sm text-error">error</span>
                <p className="text-xs text-error font-medium">{error}</p>
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary to-secondary py-3.5 text-sm font-bold text-white shadow-lg shadow-primary/30 hover:shadow-xl hover:shadow-primary/40 hover:-translate-y-0.5 focus:outline-none focus:ring-4 focus:ring-primary/30 disabled:opacity-60 disabled:hover:translate-y-0 transition-all duration-300 cursor-pointer"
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
          <p className="mt-8 text-center text-[10px] text-on-surface-variant font-medium relative z-10">
            By signing in, you agree to our{' '}
            <span className="text-primary font-bold cursor-pointer hover:underline">Terms of Service</span>{' '}
            and{' '}
            <span className="text-primary font-bold cursor-pointer hover:underline">Privacy Policy</span>.
          </p>
        </div>

        <p className="mt-6 text-center text-[11px] text-outline font-medium">
          © {new Date().getFullYear()} MyHR — {ROLE_LABELS.employee} Portal
        </p>
      </div>
    </div>
  )
}
