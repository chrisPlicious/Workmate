import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '@/lib/supabase'

type Status = 'checking' | 'ready' | 'no_session' | 'saving' | 'done'

// Isolated, non-persistent client. It never touches the shared 'myhr-auth'
// storage, so seeding it with the invite/recovery tokens cannot collide with a
// session that already exists in this browser (e.g. an HR admin in another tab).
function makeIsolatedClient(): SupabaseClient {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  })
}

export default function SetPasswordPage() {
  const navigate = useNavigate()
  const [status, setStatus] = useState<Status>('checking')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const clientRef = useRef<SupabaseClient | null>(null)

  // Parse the tokens the invite/recovery link carries in the URL hash and pin
  // them onto the isolated client. updateUser() then targets the invited user.
  useEffect(() => {
    const raw = window.location.hash.startsWith('#')
      ? window.location.hash.slice(1)
      : window.location.hash
    const params = new URLSearchParams(raw)

    const accessToken = params.get('access_token')
    const refreshToken = params.get('refresh_token')
    const errorDescription = params.get('error_description')

    if (errorDescription || !accessToken || !refreshToken) {
      setStatus('no_session')
      return
    }

    const client = makeIsolatedClient()
    clientRef.current = client

    client.auth
      .setSession({ access_token: accessToken, refresh_token: refreshToken })
      .then(({ error: sessErr }) => {
        if (sessErr) {
          setStatus('no_session')
          return
        }
        // Strip tokens from the address bar so they can't be reused/leaked.
        window.history.replaceState(null, '', window.location.pathname + window.location.search)
        setStatus('ready')
      })
      .catch(() => setStatus('no_session'))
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

    const client = clientRef.current
    if (!client) {
      setStatus('no_session')
      return
    }

    setStatus('saving')
    const { error: updErr } = await client.auth.updateUser({ password })
    if (updErr) {
      const msg =
        updErr.message === 'New password should be different from the old password.'
          ? 'Please choose a password different from your current one.'
          : updErr.message
      setError(msg)
      setStatus('ready')
      return
    }

    // Done — drop the isolated session and send them to a clean login.
    await client.auth.signOut()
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
            <p className="text-sm">Verifying your link…</p>
          </div>
        )}

        {status === 'no_session' && (
          <div className="text-center">
            <h1 className="font-display text-2xl font-bold tracking-tight text-on-surface">
              Link invalid or expired
            </h1>
            <p className="mt-2 text-sm text-on-surface-variant">
              This link is no longer valid. Ask your HR administrator to resend the invite, or use
              “Forgot password?” on the login page.
            </p>
            <button
              onClick={() => navigate('/login', { replace: true })}
              className="mt-6 w-full rounded-lg bg-primary py-3.5 text-sm font-semibold text-white transition-all duration-150 hover:bg-primary-600 active:scale-[0.98]"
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
                    className="w-full rounded-lg border border-outline bg-white px-4 py-3 pr-11 text-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all duration-150"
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
                  className="w-full rounded-lg border border-outline bg-white px-4 py-3 text-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all duration-150"
                />
              </div>

              {error && (
                <div className="flex items-center gap-2 rounded-lg border border-error-container bg-error-container px-4 py-3">
                  <span className="material-symbols-outlined icon-sm text-error">error</span>
                  <p className="text-xs font-medium text-on-error-container">{error}</p>
                </div>
              )}

              <button
                type="submit"
                disabled={status === 'saving'}
                className="mt-2 flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary py-3.5 text-sm font-semibold text-white transition-all duration-150 hover:bg-primary-600 active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-primary/50 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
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
