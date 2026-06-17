// send-notification-email — triggered by Database Webhook on notifications INSERT
// Configure in Supabase Dashboard: Database → Webhooks → notifications table → INSERT event
// Required secrets: RESEND_API_KEY, RESEND_FROM_EMAIL (e.g. "Workmate <noreply@yourdomain.com>")

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 })
  }

  const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')
  const RESEND_FROM_EMAIL = Deno.env.get('RESEND_FROM_EMAIL') ?? 'Workmate <onboarding@resend.dev>'

  if (!RESEND_API_KEY) {
    console.error('RESEND_API_KEY not configured')
    return new Response(JSON.stringify({ error: 'Email service not configured' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  let body: { record?: { id: string }; notification_id?: string }
  try {
    body = await req.json()
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  // Accept both Database Webhook payload (body.record.id) and direct call (body.notification_id)
  const notificationId = body.record?.id ?? body.notification_id
  if (!notificationId) {
    return new Response(JSON.stringify({ error: 'notification_id required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false } },
  )

  const { data: notification, error: fetchErr } = await supabase
    .from('notifications')
    .select('*, user:user_id(email, full_name)')
    .eq('id', notificationId)
    .single()

  if (fetchErr || !notification) {
    console.error('Notification not found:', fetchErr?.message)
    return new Response(JSON.stringify({ error: 'Notification not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  // Payslip emails are handled by Phase 6 webhook — skip here
  if (notification.type === 'payslip') {
    return new Response(JSON.stringify({ skipped: 'payslip handled by Phase 6' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const user = notification.user as { email: string; full_name: string }

  const resendRes = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: RESEND_FROM_EMAIL,
      to: [user.email],
      subject: notification.title,
      html: `
        <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;">
          <div style="background:#185FA5;border-radius:8px;padding:16px 20px;margin-bottom:20px;">
            <span style="color:#fff;font-weight:700;font-size:16px;">Workmate</span>
          </div>
          <h2 style="color:#185FA5;margin-top:0;">${notification.title}</h2>
          <p style="color:#444;line-height:1.6;">${notification.body}</p>
          <hr style="border:none;border-top:1px solid #eee;margin:24px 0;" />
          <p style="color:#999;font-size:12px;">
            You received this notification as a Workmate user.
          </p>
        </div>
      `,
    }),
  })

  if (!resendRes.ok) {
    const detail = await resendRes.text()
    console.error('Resend failed:', detail)
    return new Response(JSON.stringify({ error: 'Email send failed', detail }), {
      status: 502,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  console.log(`Email sent for notification ${notificationId} to ${user.email}`)
  return new Response(JSON.stringify({ sent: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
})
