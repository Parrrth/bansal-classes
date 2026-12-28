// app/api/admin/superadmin/admins/[adminId]/reset-password/route.ts
// Superadmin only.
// POST {}              — email the admin a reset link
// POST { newPassword } — set the password directly, no email needed
import { NextResponse, type NextRequest } from 'next/server'
import { requireRole } from '@/lib/requireAdmin'
import { createServiceClient } from '@/lib/supabase/server'
import { appendAuditLog } from '@/lib/auditLog'
import { instituteUrl } from '@/lib/tenantConfig'

type Params = { params: Promise<{ adminId: string }> }

const MIN_PASSWORD = 8

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const { admin: caller, error } = await requireRole('superadmin', request)
    if (!caller) return NextResponse.json({ error }, { status: error === 'Unauthorized' ? 401 : 403 })

    const { adminId } = await params
    const body = await request.json().catch(() => ({}))
    const direct = body?.newPassword !== undefined
    const newPassword = String(body?.newPassword ?? '')

    if (direct && newPassword.trim().length < MIN_PASSWORD) {
      return NextResponse.json({ error: `Password must be at least ${MIN_PASSWORD} characters.` }, { status: 400 })
    }

    const service = createServiceClient()
    // Superadmins manage admins of every institute, as in the Team and Superadmin lists
    const { data: target } = await service
      .from('admins')
      .select('id, name, email, role, tenant_id, auth_user_id')
      .eq('id', adminId)
      .maybeSingle()

    if (!target) return NextResponse.json({ error: 'Admin not found.' }, { status: 404 })
    if (target.role === 'superadmin') {
      return NextResponse.json({ error: 'A superadmin password cannot be reset from here.' }, { status: 403 })
    }

    if (direct) {
      if (!target.auth_user_id) {
        return NextResponse.json({ error: 'This admin has no login account.' }, { status: 400 })
      }
      const { error: updateError } = await service.auth.admin.updateUserById(target.auth_user_id, { password: newPassword })
      if (updateError) return NextResponse.json({ error: updateError.message }, { status: 400 })
    } else {
      if (!target.email) return NextResponse.json({ error: 'This admin has no email address.' }, { status: 400 })
      const { data: institute } = await service.from('tenant_settings').select('slug').eq('id', target.tenant_id).maybeSingle()
      const { error: emailError } = await service.auth.resetPasswordForEmail(target.email, {
        redirectTo: `${instituteUrl(institute?.slug)}/portal?tab=admin&reset=1`,
      })
      if (emailError) return NextResponse.json({ error: emailError.message }, { status: 500 })
    }

    await appendAuditLog({
      tenant_id:      target.tenant_id,
      actor_admin_id: caller.id,
      actor_type:     'superadmin',
      action_type:    'admin_password_reset',
      target_type:    'admin',
      target_id:      adminId,
      target_label:   target.name ?? target.email ?? adminId,
      metadata:       { method: direct ? 'set_by_superadmin' : 'email_link' },
    })

    return NextResponse.json({
      success: true,
      message: direct ? 'Password changed.' : `Password reset email sent to ${target.email}.`,
    })
  } catch (err) {
    console.error('[superadmin/admins/reset-password]', err)
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 })
  }
}
