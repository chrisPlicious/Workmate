// request-password-reset — public endpoint that emails a password-reset link
// via SMTP (our provider), instead of Supabase's built-in auth mailer.
// Generates a recovery link landing on the app's /set-password page.
// Required secrets: SERVICE_ROLE_KEY, SUPABASE_URL, APP_URL,
//                   EMAIL_SERVER_HOST/PORT/USER/PASSWORD, EMAIL_FROM
// Deployed with verify_jwt=false (public). Always returns 200 to avoid
// leaking which emails are registered (no account enumeration).

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { sendEmail } from '../_shared/email.ts'
import { corsHeaders } from '../_shared/cors.ts'

// Rate limit: max sends per email within the window. Always returns 200 either
// way, so this never reveals whether an address is registered.
const RL_WINDOW_MIN = 15
const RL_MAX_PER_EMAIL = 5

const ok = (cors: Record<string, string>) =>
  Response.json({ data: { ok: true }, error: null }, { headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  const cors = corsHeaders(req)
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return new Response('Method Not Allowed', { status: 405, headers: cors })

  let email = ''
  try {
    const body = await req.json()
    email = String(body?.email ?? '').trim().toLowerCase()
  } catch {
    return ok(cors)
  }
  if (!email) return ok(cors)

  const appUrl = Deno.env.get('APP_URL')
  const serviceRoleKey = Deno.env.get('SERVICE_ROLE_KEY')
  if (!appUrl || !serviceRoleKey) {
    console.error('[request-password-reset] APP_URL or SERVICE_ROLE_KEY not set')
    return ok(cors)
  }

  const adminClient = createClient(Deno.env.get('SUPABASE_URL')!, serviceRoleKey)

  // Throttle reset emails per address (anti email-bombing). Service-role client
  // is required — password_reset_attempts has RLS enabled with no policies.
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null
  const since = new Date(Date.now() - RL_WINDOW_MIN * 60_000).toISOString()
  const { count } = await adminClient
    .from('password_reset_attempts')
    .select('id', { count: 'exact', head: true })
    .eq('email', email)
    .gte('created_at', since)
  if ((count ?? 0) >= RL_MAX_PER_EMAIL) {
    console.warn('[request-password-reset] rate limit hit for', email)
    return ok(cors)
  }
  await adminClient.from('password_reset_attempts').insert({ email, ip })

  const redirectTo = `${appUrl.replace(/\/$/, '')}/set-password`

  const { data: linkData, error: linkErr } = await adminClient.auth.admin.generateLink({
    type: 'recovery',
    email,
    options: { redirectTo },
  })

  const actionLink = linkData?.properties?.action_link
  // Unknown email → generateLink errors. Swallow and still return 200.
  if (linkErr || !actionLink) {
    console.warn('[request-password-reset] no link for', email, linkErr?.message)
    return ok(cors)
  }

  try {
    await sendEmail({
      to: email,
      subject: 'Reset your Workmate password',
      html: `
        <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;">
          <div style="background:#185FA5;border-radius:8px;padding:16px 20px;margin-bottom:20px;">
            <span style="color:#fff;font-weight:700;font-size:16px;">Workmate</span>
          </div>
          <h2 style="color:#185FA5;margin-top:0;">Reset your password</h2>
          <p style="color:#444;line-height:1.6;">
            We received a request to reset your Workmate password. Click below to choose a new one.
            If you did not request this, you can safely ignore this email.
          </p>
          <p style="margin:28px 0;">
            <a href="${actionLink}"
               style="background:#185FA5;color:#fff;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:600;display:inline-block;">
              Reset password
            </a>
          </p>
          <p style="color:#999;font-size:12px;line-height:1.6;">
            If the button does not work, copy and paste this link into your browser:<br/>
            <a href="${actionLink}" style="color:#185FA5;word-break:break-all;">${actionLink}</a>
          </p>
          <hr style="border:none;border-top:1px solid #eee;margin:24px 0;" />
          <p style="color:#999;font-size:12px;">This reset link expires for security.</p>
        </div>
      `,
    })
  } catch (err) {
    console.error('[request-password-reset] email send failed:', err instanceof Error ? err.message : String(err))
  }

  return ok(cors)
})
