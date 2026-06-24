// Shared SMTP email sender — replaces Resend HTTP API.
// Uses denomailer over SMTP (e.g. GoDaddy smtpout.secureserver.net:465, implicit TLS).
// Required secrets:
//   EMAIL_SERVER_HOST     e.g. smtpout.secureserver.net
//   EMAIL_SERVER_PORT     e.g. 465  (465 = implicit TLS, 587 = STARTTLS)
//   EMAIL_SERVER_USER     SMTP login (full mailbox address)
//   EMAIL_SERVER_PASSWORD SMTP password
//   EMAIL_FROM            default From, e.g. "Paxie <support@paxyroll.com>"

import { SMTPClient } from 'https://deno.land/x/denomailer@1.6.0/mod.ts'

export interface SendEmailArgs {
  to: string | string[]
  subject: string
  html: string
  from?: string
}

export async function sendEmail({ to, subject, html, from }: SendEmailArgs): Promise<void> {
  const host = Deno.env.get('EMAIL_SERVER_HOST')
  const port = Number(Deno.env.get('EMAIL_SERVER_PORT') ?? '465')
  const username = Deno.env.get('EMAIL_SERVER_USER')
  const password = Deno.env.get('EMAIL_SERVER_PASSWORD')
  const fromAddr = from ?? Deno.env.get('EMAIL_FROM')

  if (!host || !username || !password || !fromAddr) {
    throw new Error('SMTP not configured (need EMAIL_SERVER_HOST/USER/PASSWORD/EMAIL_FROM)')
  }

  // Port 465 = implicit TLS (connect over TLS). 587 = STARTTLS upgrade.
  const implicitTls = port === 465

  const client = new SMTPClient({
    connection: {
      hostname: host,
      port,
      tls: implicitTls,
      auth: { username, password },
    },
  })

  // Some SMTP servers (e.g. GoDaddy) reject bare LF — RFC 822 requires CRLF.
  const crlfHtml = html.replace(/\r?\n/g, '\r\n')

  const safeSubject = subject.replace(/[\r\n]/g, ' ')
  try {
    await client.send({
      from: fromAddr,
      to,
      subject: safeSubject,
      content: 'text/html',
      html: crlfHtml,
    })
  } finally {
    await client.close()
  }
}
