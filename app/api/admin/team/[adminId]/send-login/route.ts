// POST /api/admin/team/[adminId]/send-login — { email? }
// An admin still on a temporary password gets a new one, at a corrected address if given.
// An admin who chose their own password gets a link to reset it. Nobody else ever sees either.
import { NextRequest, NextResponse } from 'next/server'
import { manageAdmin, MAIL_NOT_READY, resendAdminLogin } from '@/lib/adminAccounts'
import { emailResetLink } from '@/lib/accountLogin'
import { appendAuditLog } from '@/lib/auditLog'
import { mailConfigured } from '@/lib/mailer'
import { loginEmail } from '@/lib/validation'
import { instituteUrl } from '@/lib/tenantConfig'

const fail = (status: number, error: string) => NextResponse.json({ error }, { status })

export async function POST(req: NextRequest, { params }: { params: Promise<{ adminId: string }> }) {
  try {
    const managed = await manageAdmin((await params).adminId)
    if (!managed.ok) return fail(managed.status, managed.error)
    const { actor, target, service } = managed
    if (!target.is_active) return fail(409, 'This admin is suspended. Enable the account first.')
    if (!mailConfigured()) return fail(503, MAIL_NOT_READY)

    const waiting = target.must_change_password || !target.auth_user_id
    let email: string
    let sent: boolean
    if (waiting) {
      const parsed = loginEmail().safeParse((await req.json().catch(() => null))?.email ?? target.email)
      if (!parsed.success) return fail(400, parsed.error.issues[0].message)
      email = parsed.data
      const result = await resendAdminLogin(service, target, email)
      if (!result.ok) return fail(result.status, result.error)
      sent = result.emailSent
    } else {
      // The saved email can differ from the login's own; only that one can receive a working link
      const { data: account } = await service.auth.admin.getUserById(target.auth_user_id!)
      if (!account.user?.email) return fail(400, 'This admin has no login email.')
      email = account.user.email
      const { data: institute } = await service
        .from('tenant_settings').select('slug').eq('id', target.tenant_id).maybeSingle()
      sent = await emailResetLink(service, { tenantId: target.tenant_id, name: target.name, email, site: instituteUrl(institute?.slug) })
    }

    await appendAuditLog({
      tenant_id: target.tenant_id, actor_admin_id: actor.id, actor_type: actor.role === 'superadmin' ? 'superadmin' : 'admin',
      action_type: 'admin_password_reset', target_type: 'admin', target_id: target.id,
      target_label: target.name ?? email, metadata: { sent: waiting ? 'temporary password' : 'reset link', email },
    })
    return sent
      ? NextResponse.json({ success: true, message: `${waiting ? 'Login details' : 'Password reset link'} sent to ${email}.` })
      : fail(502, `The email to ${email} could not be sent. Please try again.`)
  } catch (err) {
    console.error('[admin/team/send-login]', err)
    return fail(500, 'Internal server error.')
  }
}
