// DELETE /api/admin/team/[adminId] — superadmin only. Removes the admin and their login for good.
// Payments, exams, pages and the activity log stay; the database only clears the admin's name from them.
import { NextRequest, NextResponse } from 'next/server'
import { manageAdmin } from '@/lib/adminAccounts'
import { isPlatformOwner } from '@/lib/requireAdmin'
import { appendAuditLog } from '@/lib/auditLog'

const fail = (status: number, error: string) => NextResponse.json({ error }, { status })

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ adminId: string }> }) {
  try {
    const managed = await manageAdmin((await params).adminId)
    if (!managed.ok) return fail(managed.status, managed.error)
    const { actor, target, service } = managed
    if (actor.role !== 'superadmin') return fail(403, 'Only the superadmin can delete an admin. You can suspend them instead.')
    if (await isPlatformOwner(target)) return fail(409, 'This admin is on the platform team, so they cannot be deleted here.')

    const { error: deleteError } = await service
      .from('admins').delete().eq('id', target.id).eq('tenant_id', target.tenant_id)
    if (deleteError) {
      console.error('[admin/team/delete]', deleteError.message)
      return fail(500, 'The admin could not be deleted. Nothing was changed.')
    }

    // The database removes the login together with the admin. If it could not, do it here, or the
    // email address could never be invited again. A login a student also uses stays.
    if (target.auth_user_id) {
      const { data: student, error: studentError } = await service
        .from('students').select('id').eq('auth_user_id', target.auth_user_id).limit(1).maybeSingle()
      if (!student && !studentError) {
        const { error } = await service.auth.admin.deleteUser(target.auth_user_id)
        if (error && error.status !== 404) console.error('[admin/team/delete] login:', error.message)
      }
    }

    await appendAuditLog({
      tenant_id: target.tenant_id, actor_admin_id: actor.id, actor_type: 'superadmin',
      action_type: 'admin_deleted', target_type: 'admin', target_id: target.id,
      target_label: target.name ?? target.email ?? target.id, metadata: { email: target.email, role: target.role },
    })
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[admin/team/delete]', err)
    return fail(500, 'Internal server error.')
  }
}
