import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'

type Status = 'checking' | 'ready' | 'no_session' | 'saving' | 'done'

export default function SetPasswordPage() {
  const navigate = useNavigate()
  const [status, setStatus] = useState<Status>('checking')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // The invite/recovery link carries tokens in the URL hash. The supabase client
  // (detectSessionInUrl: true) consumes them and emits a session. Wait for it.
  useEffect(() => {
    let settled = false

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (settled) return
      if (session) {
        settled = true
        setStatus('ready')
      }
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        settled = true
        setStatus('ready')
      }
    })

    // Grace period for the client to parse the URL hash before giving up.
    const timer = setTimeout(() => {
      if (!settled) setStatus('no_session')
    }, 2500)

    return () => {
      subscription.unsubscribe()
      clearTimeout(timer)
    }
  }, [])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }

    setStatus('saving')
    const { error: updErr } = await supabase.auth.updateUser({ password })
    if (updErr) {
      setError(updErr.message)
      setStatus('ready')
      return
    }

    // Force a clean login with the new password.
    await supabase.auth.signOut()
    setStatus('done')
    setTimeout(() => navigate('/login', { replace: true }), 1800)
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-white px-6 py-12">
      <div className="w-full max-w-sm">
        <div className="flex items-center justify-center">
          <img
            src={`${import.meta.env.BASE_URL}logo.png`}
            alt="Workmate"
            className="h-20 w-20 object-contain mb-6"
          />
        </div>

        {status === 'checking' && (
          <div className="flex flex-col items-center gap-3 py-8 text-on-surface-variant">
            <span className="material-symbols-outlined animate-spin text-primary text-3xl">
              progress_activity
            </span>
            <p className="text-sm">Verifying your invite…</p>
          </div>
        )}

        {status === 'no_session' && (
          <div className="text-center">
            <h1 className="font-display text-2xl font-bold tracking-tight text-on-surface">
              Link invalid or expired
            </h1>
            <p className="mt-2 text-sm text-on-surface-variant">
              This invite link is no longer valid. Ask your HR administrator to resend it.
            </p>
            <button
              onClick={() => navigate('/login', { replace: true })}
              className="mt-6 w-full rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 py-3.5 text-sm font-semibold text-white transition-all hover:opacity-90"
            >
              Go to login
            </button>
          </div>
        )}

        {status === 'done' && (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <span className="material-symbols-outlined text-green-500 text-4xl">check_circle</span>
            <h1 className="font-display text-xl font-bold tracking-tight text-on-surface">
              Password set
            </h1>
            <p className="text-sm text-on-surface-variant">Redirecting you to login…</p>
          </div>
        )}

        {(status === 'ready' || status === 'saving') && (
          <>
            <div className="mb-8">
              <h1 className="font-display text-2xl font-bold tracking-tight text-on-surface">
                Set your password
              </h1>
              <p className="mt-1.5 text-sm text-on-surface-variant">
                Choose a password to finish setting up your account.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="new-password"
                  className="mb-1.5 block text-xs font-semibold text-on-surface"
                >
                  New Password
                </label>
                <div className="relative">
                  <input
                    id="new-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="w-full rounded-xl border border-outline-variant bg-white px-4 py-3 pr-11 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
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

              <div>
                <label
                  htmlFor="confirm-password"
                  className="mb-1.5 block text-xs font-semibold text-on-surface"
                >
                  Confirm Password
                </label>
                <input
                  id="confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full rounded-xl border border-outline-variant bg-white px-4 py-3 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                />
              </div>

              {error && (
                <div className="flex items-center gap-2 rounded-xl border border-error/20 bg-error/10 px-4 py-3">
                  <span className="material-symbols-outlined icon-sm text-error">error</span>
                  <p className="text-xs font-medium text-error">{error}</p>
                </div>
              )}

              <button
                type="submit"
                disabled={status === 'saving'}
                className="mt-2 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 py-3.5 text-sm font-semibold text-white transition-all hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {status === 'saving' ? (
                  <span className="material-symbols-outlined icon-sm animate-spin">
                    progress_activity
                  </span>
                ) : (
                  'Set password & continue'
                )}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}
