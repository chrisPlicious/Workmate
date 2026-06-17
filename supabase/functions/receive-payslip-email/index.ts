// receive-payslip-email — SendGrid Inbound Parse webhook handler
// Configure in SendGrid: Settings → Inbound Parse → add host/URL
// Webhook URL: https://<project-ref>.supabase.co/functions/v1/receive-payslip-email?secret=<PAYSLIP_WEBHOOK_SECRET>
// Required secrets: PAYSLIP_WEBHOOK_SECRET, RESEND_API_KEY, RESEND_FROM_EMAIL,
//                   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

function sanitizeHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/<object[\s\S]*?<\/object>/gi, '')
    .replace(/<embed[^>]*>/gi, '')
    .replace(/<form[\s\S]*?<\/form>/gi, '')
    .replace(/\son\w+\s*=\s*"[^"]*"/gi, '')
    .replace(/\son\w+\s*=\s*'[^']*'/gi, '')
    .replace(/\son\w+\s*=\s*[^\s>]*/gi, '')
    .replace(/href\s*=\s*"javascript:[^"]*"/gi, 'href="#"')
    .replace(/href\s*=\s*'javascript:[^']*'/gi, "href='#'")
    .replace(/src\s*=\s*"javascript:[^"]*"/gi, 'src=""')
    .replace(/src\s*=\s*'javascript:[^']*'/gi, "src=''")
}

function extractEmail(raw: string): string {
  const angle = raw.match(/<([^>]+@[^>]+)>/)
  if (angle) return angle[1].toLowerCase().trim()
  const plain = raw.match(/([^\s<>"]+@[^\s<>"]+)/)
  return plain ? plain[1].toLowerCase().trim() : raw.toLowerCase().trim()
}

function extractName(raw: string): string {
  return raw.replace(/<[^>]+>/, '').trim().replace(/^["']|["']$/g, '') || extractEmail(raw)
}

async function sendPayslipArrivalEmail(
  toEmail: string,
  fullName: string,
  subject: string,
  fromName: string,
) {
  const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')
  if (!RESEND_API_KEY) return
  const RESEND_FROM = Deno.env.get('RESEND_FROM_EMAIL') ?? 'Workmate <onboarding@resend.dev>'
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: RESEND_FROM,
      to: [toEmail],
      subject: `New Payslip Available: ${subject}`,
      html: `
        <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;">
          <div style="background:#185FA5;border-radius:8px;padding:16px 20px;margin-bottom:20px;">
            <span style="color:#fff;font-weight:700;font-size:16px;">Workmate</span>
          </div>
          <h2 style="color:#185FA5;margin-top:0;">New Payslip Available</h2>
          <p style="color:#444;line-height:1.6;">Hi ${fullName},</p>
          <p style="color:#444;line-height:1.6;">
            A payslip from <strong>${fromName}</strong> has arrived.<br/>
            Subject: <strong>${subject}</strong>
          </p>
          <p style="color:#444;line-height:1.6;">View it securely in the Workmate app under <strong>Notifications</strong>.</p>
          <hr style="border:none;border-top:1px solid #eee;margin:24px 0;" />
          <p style="color:#999;font-size:12px;">You received this because a payslip email was sent to your registered address.</p>
        </div>
      `,
    }),
  })
  if (!res.ok) console.error('Resend failed:', await res.text())
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 })
  }

  const url = new URL(req.url)
  const WEBHOOK_SECRET = Deno.env.get('PAYSLIP_WEBHOOK_SECRET')
  if (WEBHOOK_SECRET && url.searchParams.get('secret') !== WEBHOOK_SECRET) {
    return new Response('Unauthorized', { status: 401 })
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false } },
  )

  let formData: FormData
  try {
    formData = await req.formData()
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid form data' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const fromRaw = (formData.get('from') as string) ?? ''
  const toRaw = (formData.get('to') as string) ?? ''
  const subject = ((formData.get('subject') as string) ?? '').slice(0, 500)
  const htmlRaw =
    (formData.get('html') as string) ?? (formData.get('text') as string) ?? ''
  const dkim = (formData.get('dkim') as string) ?? ''
  const spf = (formData.get('SPF') as string) ?? ''

  const fromEmail = extractEmail(fromRaw)
  const fromName = extractName(fromRaw)
  const toEmail = extractEmail(toRaw)

  const { data: settings } = await supabase
    .from('company_settings')
    .select('payslip_sender_allowlist, email_provider_config')
    .single()

  const allowlist: string[] = settings?.payslip_sender_allowlist ?? []
  if (allowlist.length > 0 && !allowlist.includes(fromEmail)) {
    console.warn(`Rejected: sender ${fromEmail} not in allowlist`)
    return new Response(JSON.stringify({ rejected: 'sender_not_allowed' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const emailConfig = (settings?.email_provider_config ?? {}) as Record<string, unknown>
  if (emailConfig.strict_auth === true) {
    const dkimOk = dkim.toLowerCase().includes('pass')
    const spfOk = spf.toLowerCase().includes('pass')
    if (!dkimOk && !spfOk) {
      console.warn(`strict_auth: SPF/DKIM both failed from ${fromEmail}`)
      return new Response(JSON.stringify({ rejected: 'auth_failed' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  }

  const htmlBody = sanitizeHtml(htmlRaw).slice(0, 500_000)
  const metadata = {
    from_email: fromEmail,
    from_name: fromName,
    subject,
    html_body: htmlBody,
    received_at: new Date().toISOString(),
  }

  const { data: employee } = await supabase
    .from('users')
    .select('id, email, full_name')
    .eq('email', toEmail)
    .eq('is_active', true)
    .single()

  if (employee) {
    const { data: notifId, error: notifErr } = await supabase.rpc('create_notification', {
      p_user_id: employee.id,
      p_title: subject || 'New Payslip',
      p_body: `Your payslip from ${fromName} has arrived.`,
      p_type: 'payslip',
      p_metadata: metadata,
    })

    if (notifErr) {
      console.error('create_notification failed:', notifErr.message)
      return new Response(JSON.stringify({ error: notifErr.message }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    await sendPayslipArrivalEmail(employee.email, employee.full_name, subject, fromName)
    console.log(`Payslip notification ${notifId} created for ${employee.email}`)
    return new Response(JSON.stringify({ received: true, notification_id: notifId }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  // Fallback: unknown recipient — notify all HR admins for manual review
  const { data: hrAdmins } = await supabase
    .from('users')
    .select('id')
    .eq('role', 'hr_admin')
    .eq('is_active', true)

  if (hrAdmins && hrAdmins.length > 0) {
    for (const admin of hrAdmins) {
      await supabase.rpc('create_notification', {
        p_user_id: admin.id,
        p_title: 'Unmatched Payslip Email',
        p_body: `Payslip from ${fromName} (${fromEmail}) could not be matched. Sent to: ${toEmail}`,
        p_type: 'system',
        p_metadata: { ...metadata, unmatched_to: toEmail },
      })
    }
    console.warn(`Unmatched payslip ${fromEmail}→${toEmail}: notified ${hrAdmins.length} HR admin(s)`)
  }

  return new Response(JSON.stringify({ received: true, matched: false }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
})
