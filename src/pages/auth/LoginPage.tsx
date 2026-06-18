import { useState, type FormEvent } from 'react'
import { useNavigate, Navigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import { ROLE_LABELS } from '@/types'
import type { UserRole } from '@/types'

const ROLE_HOME: Record<UserRole, string> = {
  employee: '/employee/dashboard',
  manager: '/manager/dashboard',
  hr_admin: '/hr-admin/dashboard',
  super_admin: '/super-admin/dashboard',
  ceo: '/super-admin/dashboard',
}

export default function LoginPage() {
  const { signIn, session, user } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [resetMsg, setResetMsg] = useState<string | null>(null)
  const [resetLoading, setResetLoading] = useState(false)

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

  async function handleForgotPassword() {
    setError(null)
    setResetMsg(null)
    if (!email.trim()) {
      setError('Enter your work email above first, then click “Forgot password?”.')
      return
    }
    setResetLoading(true)
    try {
      await supabase.functions.invoke('request-password-reset', {
        body: { email: email.trim().toLowerCase() },
      })
    } catch {
      // Intentionally ignored — we never reveal whether the email exists.
    }
    setResetLoading(false)
    setResetMsg('If an account exists for that email, a reset link is on its way.')
  }

  return (
    <div className="flex min-h-screen">

      {/* ── Left panel: image ── */}
      <div className="relative hidden lg:block lg:w-1/2 xl:w-3/5 overflow-hidden">
        <img
          src={`${import.meta.env.BASE_URL}login.jpg`}
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-center"
          draggable={false}
        />
        {/* Gradient overlay: top dark for logo, bottom heavy for card */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/65 pointer-events-none" />

        {/* Brand mark — top left */}
        {/* <div className="absolute top-8 left-8 z-10 flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 border border-white/25">
            <span>
              <img src={`${import.meta.env.BASE_URL}logo.png`} alt="Workmate" className="h-9 w-9 object-contain" />
            </span>
          </div>

          <span className="font-display text-lg font-bold tracking-tight text-white">Workmate</span>
        </div> */}

        {/* Trust card — bottom left */}
        <div className="absolute bottom-10 left-8 right-8 z-10">
          <div className="rounded-2xl bg-black/30 border border-white/15 px-6 py-5">
            <p className="font-display text-lg font-semibold leading-snug text-white">
              Your team, organized.
            </p>
            <p className="mt-2 text-sm leading-relaxed text-white/70">
              Attendance, leave, onboarding, and AI-powered HR — all in one place.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
              {[
                { icon: 'schedule', label: 'Attendance' },
                { icon: 'event_available', label: 'Leave' },
                { icon: 'auto_awesome', label: 'AI Assistant' },
              ].map(({ icon, label }) => (
                <span key={label} className="flex items-center gap-1.5 text-xs font-medium text-white/60">
                  <span className="material-symbols-outlined text-white/50" style={{ fontSize: 13 }}>
                    {icon}
                  </span>
                  {label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── Right panel: form ── */}
      <div className="flex flex-1 flex-col items-center justify-center bg-white px-6 py-12 sm:px-10 lg:px-14">
        <div className="w-full max-w-sm login-panel-in">

          {/* Mobile logo (hidden on lg+) */}
          {/* <div className="mb-6 flex items-center gap-2.5 lg:hidden">
            <img src={`${import.meta.env.BASE_URL}logo.png`} alt="Workmate" className="h-9 w-9 object-contain" />
            <span className="font-display text-lg font-bold tracking-tight text-on-surface">Workmate</span>
          </div> */}

          <div className="flex items-center justify-center">
            <img src={`${import.meta.env.BASE_URL}logo.png`} alt="Workmate" className="h-24 w-24 object-contain mb-6 lg:mb-12" />
          </div>

          {/* Heading */}
          <div className="mb-8">
            <h1 className="font-display text-2xl font-bold tracking-tight text-on-surface" style={{ textWrap: 'balance' } as React.CSSProperties}>
              Welcome back
            </h1>
            <p className="mt-1.5 text-sm text-on-surface-variant">
              Sign in to your account to continue.
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">

            {/* Email */}
            <div>
              <label htmlFor="login-email" className="mb-1.5 block text-xs font-semibold text-on-surface">
                Work Email
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full rounded-xl border border-outline-variant bg-white px-4 py-3 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all duration-150"
              />
            </div>

            {/* Password */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="login-password" className="text-xs font-semibold text-on-surface">
                  Password
                </label>
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  disabled={resetLoading}
                  className="text-xs font-medium text-primary hover:text-primary-600 transition-colors disabled:opacity-60"
                >
                  {resetLoading ? 'Sending…' : 'Forgot password?'}
                </button>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-outline-variant bg-white px-4 py-3 pr-11 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all duration-150"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface transition-colors"
                >
                  <span className="material-symbols-outlined icon-sm">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </div>

            {/* Remember me */}
            <div className="flex items-center gap-2.5 pt-0.5">
              <input
                id="login-remember"
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 cursor-pointer rounded border-outline-variant accent-primary"
              />
              <label htmlFor="login-remember" className="cursor-pointer select-none text-xs text-on-surface-variant">
                Remember me for 30 days
              </label>
            </div>

            {/* Error */}
            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-error/20 bg-error/10 px-4 py-3">
                <span className="material-symbols-outlined icon-sm text-error">error</span>
                <p className="text-xs font-medium text-error">{error}</p>
              </div>
            )}

            {/* Password-reset confirmation */}
            {resetMsg && (
              <div className="flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/10 px-4 py-3">
                <span className="material-symbols-outlined icon-sm text-primary">mail</span>
                <p className="text-xs font-medium text-primary">{resetMsg}</p>
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="mt-2 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 py-3.5 text-sm font-semibold text-white transition-all duration-150 hover:bg-primary-600 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <span className="material-symbols-outlined icon-sm animate-spin">progress_activity</span>
              ) : (
                'Sign in'
              )}
            </button>
          </form>

          {/* Footer links */}
          <p className="mt-8 text-center text-xs text-on-surface-variant">
            Need access?{' '}
            <span className="font-medium text-primary">Contact your HR administrator.</span>
          </p>

          <p className="mt-5 text-center text-[11px] text-outline">
            © {new Date().getFullYear()} Workmate · {ROLE_LABELS.employee} Portal
          </p>
        </div>
      </div>

    </div>
  )
}
