import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { sendEmail } from '../_shared/email.ts'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  const authHeader = req.headers.get('Authorization')
  if (!authHeader) {
    return Response.json({ error: 'Unauthorized' }, { status: 401, headers: cors })
  }

  const anonClient = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: authHeader } } },
  )

  const { data: { user: caller } } = await anonClient.auth.getUser()
  if (!caller) return Response.json({ error: 'Unauthorized' }, { status: 401, headers: cors })

  const { data: callerProfile } = await anonClient
    .from('users').select('role').eq('id', caller.id).single()

  if (!callerProfile || !['hr_admin', 'super_admin'].includes(callerProfile.role)) {
    return Response.json({ error: 'Forbidden' }, { status: 403, headers: cors })
  }

  const serviceRoleKey = Deno.env.get('SERVICE_ROLE_KEY')
  if (!serviceRoleKey) {
    console.error('[admin-invite-user] SERVICE_ROLE_KEY secret not set')
    return Response.json({ error: 'Server misconfiguration: SERVICE_ROLE_KEY not set' }, { status: 500, headers: cors })
  }

  const adminClient = createClient(
    Deno.env.get('SUPABASE_URL')!,
    serviceRoleKey,
  )

  const body = await req.json()
  const { email, full_name, role, department_id, manager_id, position, phone, hire_date, birthday } = body

  if (!email || !full_name) {
    return Response.json({ error: 'email and full_name are required' }, { status: 400, headers: cors })
  }

  // email_confirm: true — admin auto-confirms so user can reset password via forgot-password flow
  // password required by Supabase auth API when creating without OTP flow
  const tempPassword = crypto.randomUUID() + crypto.randomUUID()
  const { data: { user: newUser }, error: createErr } = await adminClient.auth.admin.createUser({
    email,
    password: tempPassword,
    email_confirm: true,
    user_metadata: { full_name, role: role ?? 'employee' },
  })

  if (createErr || !newUser) {
    return Response.json({ error: createErr?.message ?? 'Failed to create user' }, { status: 400, headers: cors })
  }

  const { data: profile, error: updateErr } = await adminClient
    .from('users')
    .update({ role, department_id, manager_id, position, phone, hire_date, birthday })
    .eq('id', newUser.id)
    .select()
    .single()

  if (updateErr) {
    return Response.json({ error: updateErr.message }, { status: 400, headers: cors })
  }

  await anonClient.rpc('write_audit', {
    p_action: 'employee.create',
    p_entity_type: 'user',
    p_entity_id: newUser.id,
    p_before: null,
    p_after: { email, full_name, role },
  })

  // Generate an invite link and email it via SMTP so the new hire can set their
  // own password. We use a recovery link (the user already exists) which lands on
  // the app's /set-password page, where they choose a password then sign in.
  // APP_URL must include the app base path, e.g. https://host/myhr
  const appUrl = Deno.env.get('APP_URL')
  let emailWarning: string | null = null

  if (!appUrl) {
    emailWarning = 'APP_URL not set — invite email skipped'
    console.error('[admin-invite-user]', emailWarning)
  } else {
    const redirectTo = `${appUrl.replace(/\/$/, '')}/set-password`
    const { data: linkData, error: linkErr } = await adminClient.auth.admin.generateLink({
      type: 'recovery',
      email,
      options: { redirectTo },
    })

    const actionLink = linkData?.properties?.action_link
    if (linkErr || !actionLink) {
      emailWarning = `Invite link generation failed: ${linkErr?.message ?? 'no link returned'}`
      console.error('[admin-invite-user]', emailWarning)
    } else {
      try {
        await sendEmail({
          to: email,
          subject: 'You have been invited to Workmate',
          html: `
            <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;">
              <div style="background:#185FA5;border-radius:8px;padding:16px 20px;margin-bottom:20px;">
                <span style="color:#fff;font-weight:700;font-size:16px;">Workmate</span>
              </div>
              <h2 style="color:#185FA5;margin-top:0;">Welcome, ${full_name}!</h2>
              <p style="color:#444;line-height:1.6;">
                An account has been created for you on Workmate. Click below to set your
                password and finish activating your account.
              </p>
              <p style="margin:28px 0;">
                <a href="${actionLink}"
                   style="background:#185FA5;color:#fff;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:600;display:inline-block;">
                  Set your password
                </a>
              </p>
              <p style="color:#999;font-size:12px;line-height:1.6;">
                If the button does not work, copy and paste this link into your browser:<br/>
                <a href="${actionLink}" style="color:#185FA5;word-break:break-all;">${actionLink}</a>
              </p>
              <hr style="border:none;border-top:1px solid #eee;margin:24px 0;" />
              <p style="color:#999;font-size:12px;">This invite link expires for security. If it has expired, ask your HR administrator to resend it.</p>
            </div>
          `,
        })
      } catch (err) {
        emailWarning = `Invite email send failed: ${err instanceof Error ? err.message : String(err)}`
        console.error('[admin-invite-user]', emailWarning)
      }
    }
  }

  return Response.json({ data: profile, emailWarning }, { headers: cors })
})
