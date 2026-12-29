// PATCH /api/admin/team/[adminId]/status — { action: 'suspend' | 'enable' }
// Suspending removes every permission and bans the login. Enabling starts again from the role's defaults.
import { NextRequest, NextResponse } from 'next/server'
import { manageAdmin } from '@/lib/adminAccounts'
import { grantablePermissions, noPermissions } from '@/lib/rbac'
import { appendAuditLog } from '@/lib/auditLog'

const fail = (status: number, error: string) => NextResponse.json({ error }, { status })
const BAN = { suspend: '876600h', enable: 'none' } as const

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ adminId: string }> }) {
  try {
    const action: unknown = (await req.json().catch(() => null))?.action
    if (action !== 'suspend' && action !== 'enable') return fail(400, "action must be 'suspend' or 'enable'")

    const managed = await manageAdmin((await params).adminId)
    if (!managed.ok) return fail(managed.status, managed.error)
    const { actor, target, service } = managed

    const ban = async () => {
      if (!target.auth_user_id) return null
      const { error } = await service.auth.admin.updateUserById(target.auth_user_id, { ban_duration: BAN[action] })
      return error
    }
    // Enabling: lift the ban first, or the admin would look active but be unable to sign in
    if (action === 'enable') {
      const error = await ban()
      if (error) return fail(500, `The login could not be enabled: ${error.message}`)
    }
    const { error: updateError } = await service
      .from('admins')
      .update({
        is_active: action === 'enable',
        permissions: action === 'enable' ? grantablePermissions(target.role, actor) : noPermissions(),
      })
      .eq('id', target.id)
    if (updateError) return fail(500, updateError.message)
    if (action === 'suspend') {
      // Already locked out by is_active; the ban also stops their open sessions from renewing
      const error = await ban()
      if (error) console.error('[admin/team/status] ban:', error.message)
    }

    await appendAuditLog({
      tenant_id: target.tenant_id, actor_admin_id: actor.id, actor_type: actor.role === 'superadmin' ? 'superadmin' : 'admin',
      action_type: action === 'suspend' ? 'admin_suspended' : 'admin_reactivated',
      target_type: 'admin', target_id: target.id, target_label: target.name ?? target.email ?? target.id,
    })
    return NextResponse.json({ success: true, is_active: action === 'enable' })
  } catch (err) {
    console.error('[admin/team/status]', err)
    return fail(500, 'Internal server error.')
  }
}
