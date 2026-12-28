// POST /api/admin/send-student-login — { studentId, email }
// Creates a student's login, or replaces a temporary password they have not used yet, and emails the
// details to the student. Once a student has chosen a password, only they can change it.
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createServiceClient } from '@/lib/supabase/server'
import { requirePermission } from '@/lib/requireAdmin'
import { dbId, loginEmail, validationMessage } from '@/lib/validation'
import { appendAuditLog } from '@/lib/auditLog'
import { isPlaceholderEmail } from '@/lib/studentStatus'
import { mailConfigured } from '@/lib/mailer'
import { createAuthUser, emailLoginDetails, loginErrorMessage, temporaryPassword, TEMP_PASSWORD_FLAGS } from '@/lib/studentLogin'

const Payload = z.object({ studentId: dbId('Valid student ID required'), email: loginEmail() })
const fail = (status: number, error: string) => NextResponse.json({ error }, { status })

export async function POST(req: NextRequest) {
  try {
    const { admin, error: authError, status } = await requirePermission('can_manage_students')
    if (!admin) return fail(status, authError)

    const parsed = Payload.safeParse(await req.json().catch(() => null))
    if (!parsed.success) return fail(400, validationMessage(parsed.error))
    const { studentId, email } = parsed.data

    const service = createServiceClient()
    const { data: student } = await service
      .from('students')
      .select('id, name, tenant_id, auth_user_id, account_status, must_change_password, login_email')
      .eq('id', studentId).eq('tenant_id', admin.tenant_id).maybeSingle()
    if (!student) return fail(404, 'Student not found.')
    if (student.account_status !== 'ACTIVE') return fail(409, 'Set the account status to Active first.')
    // With an invented address they cannot use "Forgot password", so an admin has to give a real one
    if (student.auth_user_id && !student.must_change_password && !isPlaceholderEmail(student.login_email)) {
      return fail(409, 'This student has already chosen a password. They can use "Forgot password" on the login page.')
    }
    // Checked before anything changes, or the student would be left with a password nobody received
    if (!mailConfigured()) return fail(503, 'Email sending is not set up yet, so login details cannot be sent.')

    const password = temporaryPassword()
    let authUserId: string | null = student.auth_user_id
    if (authUserId) {
      // Accounts used to be linked by pasting an id, so make sure it is not an admin's
      const { data: adminAccount } = await service.from('admins').select('id').eq('auth_user_id', authUserId).maybeSingle()
      if (adminAccount) return fail(409, 'This student is linked to an admin account, so its password cannot be changed here.')
      const { error } = await service.auth.admin.updateUserById(authUserId, { email, password, email_confirm: true })
      if (error) return fail(400, loginErrorMessage(error))
    } else {
      const created = await createAuthUser(service, email, password)
      if (created.error !== null) return fail(400, created.error)
      authUserId = created.id
    }

    const { error: linkError } = await service
      .from('students')
      .update({ auth_user_id: authUserId, login_email: email, is_login_enabled: true, ...TEMP_PASSWORD_FLAGS })
      .eq('id', student.id).eq('tenant_id', student.tenant_id)
    if (linkError) {
      if (!student.auth_user_id) await service.auth.admin.deleteUser(authUserId)
      return fail(500, linkError.message)
    }

    await appendAuditLog({
      tenant_id: student.tenant_id,
      actor_admin_id: admin.id,
      action_type: 'student_updated',
      target_type: 'student',
      target_id: student.id,
      target_label: student.name || 'Unknown',
      metadata: { action: student.auth_user_id ? 'login_details_resent' : 'login_created', email },
      ip_address: req.headers.get('x-forwarded-for') ?? req.headers.get('x-real-ip') ?? undefined,
      user_agent: req.headers.get('user-agent') ?? undefined,
    })

    const sent = await emailLoginDetails(service, { tenantId: student.tenant_id, name: student.name, email, password })
    return sent
      ? NextResponse.json({ success: true, message: `Login details sent to ${email}.` })
      : fail(502, `The login is ready, but the email to ${email} could not be sent. Please try sending it again.`)
  } catch (err) {
    console.error('[send-student-login]', err)
    return fail(500, 'Internal server error')
  }
}
