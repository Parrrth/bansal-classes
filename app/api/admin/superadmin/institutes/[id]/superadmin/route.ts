// POST /api/admin/superadmin/institutes/[id]/superadmin — platform team only. { name?, email }
// Adds the institute's superadmin if it has none. Otherwise emails the superadmin a new temporary
// password: the way back in for one who forgot theirs, since they cannot reset it by email.
import { NextRequest, NextResponse } from 'next/server'
import { requirePlatformOwner } from '@/lib/requireAdmin'
import { createServiceClient } from '@/lib/supabase/server'
import { createAdmin, findSuperadmin, MAIL_NOT_READY, resendAdminLogin } from '@/lib/adminAccounts'
import { rolePermissions } from '@/lib/rbac'
import { appendAuditLog } from '@/lib/auditLog'
import { mailConfigured } from '@/lib/mailer'
import { dbId, loginEmail } from '@/lib/validation'
import { instituteInactive } from '@/lib/tenantAccess'

const fail = (status: number, error: string) => NextResponse.json({ error }, { status })

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { admin: caller, error, status } = await requirePlatformOwner()
    if (!caller) return fail(status, error)

    const tenantId = dbId('Institute not found.').safeParse((await params).id)
    if (!tenantId.success) return fail(404, 'Institute not found.')
    const body = await req.json().catch(() => null)
    const parsed = loginEmail().safeParse(body?.email)
    if (!parsed.success) return fail(400, parsed.error.issues[0].message)
    const email = parsed.data

    const service = createServiceClient()
    const { data: institute } = await service.from('tenant_settings').select('id').eq('id', tenantId.data).maybeSingle()
    if (!institute) return fail(404, 'Institute not found.')
    if (await instituteInactive(service, institute.id)) return fail(409, 'This institute is inactive. Make it active first.')
    if (!mailConfigured()) return fail(503, MAIL_NOT_READY)

    const current = await findSuperadmin(service, institute.id)
    let result, id: string, name: string
    if (current) {
      if (current.id === caller.id) return fail(400, 'Use "Change Password" for your own account.')
      if (!current.must_change_password && email !== current.email?.toLowerCase()) {
        return fail(409, 'This superadmin already uses their login, so its email address cannot be changed here.')
      }
      id = current.id
      name = current.name ?? email
      result = await resendAdminLogin(service, current, email)
      if (!result.ok) return fail(result.status, result.error)
    } else {
      name = typeof body?.name === 'string' ? body.name.trim() : ''
      if (!name) return fail(400, 'Name is required.')
      result = await createAdmin(service, {
        tenantId: institute.id, name, email, role: 'superadmin', permissions: rolePermissions('superadmin'),
      })
      if (!result.ok) return fail(result.status, result.error)
      id = result.id
    }

    await appendAuditLog({
      tenant_id: institute.id, actor_admin_id: caller.id, actor_type: 'superadmin',
      action_type: current ? 'admin_password_reset' : 'admin_created',
      target_type: 'admin', target_id: id, target_label: name, metadata: { email, by: 'platform team' },
    })
    return result.emailSent
      ? NextResponse.json({ success: true, message: `Login details sent to ${email}.` })
      : fail(502, `The login is ready, but the email to ${email} could not be sent. Please send it again.`)
  } catch (err) {
    console.error('[institutes/superadmin]', err)
    return fail(500, 'Internal server error.')
  }
}
