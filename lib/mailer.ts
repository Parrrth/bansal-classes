// lib/mailer.ts
// Server-side only. Sends email through any SMTP provider (Brevo, Resend, Gmail, SES...),
// so it works on any hosting. Settings: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM.
import nodemailer from 'nodemailer'

export function mailConfigured(): boolean {
  return !!(process.env.SMTP_HOST && process.env.MAIL_FROM)
}

type Mail = {
  to: string
  institute: string
  subject: string
  /** Paragraphs of plain text. */
  lines: string[]
  /** Shown in a box, one per row. */
  details?: { label: string; value: string }[]
  button: { label: string; url: string }
  footer: string
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** True when the mail server accepted the message. Never throws; the reason is logged without the content. */
export async function sendMail(mail: Mail): Promise<boolean> {
  if (!mailConfigured()) {
    console.error('[mailer] SMTP_HOST and MAIL_FROM are not set, email not sent')
    return false
  }
  const e = escapeHtml
  const text = [
    ...mail.lines,
    ...(mail.details ?? []).map(d => `${d.label}: ${d.value}`),
    `${mail.button.label}: ${mail.button.url}`,
    mail.footer,
  ].join('\n\n')
  const html = `<!doctype html><html lang="en"><body style="margin:0;padding:24px;background:#f8fafc;font-family:Arial,sans-serif;color:#111827">
<div style="max-width:480px;margin:0 auto;padding:28px;background:#fff;border:1px solid #e5e7eb;border-radius:12px;line-height:1.6;font-size:15px">
<h1 style="margin:0 0 16px;font-size:18px">${e(mail.institute)}</h1>
${mail.lines.map(l => `<p style="margin:0 0 14px">${e(l)}</p>`).join('\n')}
${mail.details ? `<div style="margin:0 0 18px;padding:14px;background:#f3f4f6;border-radius:8px">${mail.details.map(d => `<div>${e(d.label)}: <strong style="font-family:monospace;font-size:15px">${e(d.value)}</strong></div>`).join('')}</div>` : ''}
<p style="margin:0 0 18px"><a href="${e(mail.button.url)}" style="display:inline-block;padding:11px 20px;background:#0f766e;color:#fff;border-radius:8px;text-decoration:none;font-weight:bold">${e(mail.button.label)}</a></p>
<p style="margin:0;font-size:13px;color:#4b5563">${e(mail.footer)}</p>
</div></body></html>`

  const port = Number(process.env.SMTP_PORT || 587)
  try {
    await nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    }).sendMail({
      from: { name: mail.institute, address: process.env.MAIL_FROM! },
      to: mail.to,
      subject: mail.subject,
      text,
      html,
    })
    return true
  } catch (err) {
    console.error('[mailer]', err instanceof Error ? err.message : err)
    return false
  }
}
