// app/api/admin/rbac/[adminId]/role/route.ts
// PATCH — change an admin's role.
// Needs can_manage_admins; actors can only change and assign roles below their own.

import { NextRequest, NextResponse } from 'next/server'
import { manageAdmin }               from '@/lib/adminAccounts'
import { canAssignRole, grantablePermissions, type AdminRole } from '@/lib/rbac'
import { appendAuditLog }            from '@/lib/auditLog'

const VALID_ROLES: AdminRole[] = [
  'superadmin', 'owner_admin', 'content_admin', 'ops_admin', 'read_only',
]

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ adminId: string }> }
) {
  const { adminId } = await params
  const managed = await manageAdmin(adminId)
  if (!managed.ok) return NextResponse.json({ error: managed.error }, { status: managed.status })
  const { actor, target, service } = managed
  if (!target.is_active) {
    return NextResponse.json({ error: 'This admin is suspended. Enable the account first.' }, { status: 409 })
  }

  const body = await req.json().catch(() => null)
  const newRole: AdminRole | undefined = body?.role

  if (!newRole || !VALID_ROLES.includes(newRole)) {
    return NextResponse.json(
      { error: 'Invalid role. Must be one of: ' + VALID_ROLES.join(', ') },
      { status: 400 }
    )
  }

  if (!canAssignRole(actor.role, newRole)) {
    return NextResponse.json(
      { error: `Forbidden: you cannot assign role '${newRole}'.` },
      { status: 403 }
    )
  }

  const previousRole = target.role

  // Apply the role change
  const { error: updateErr } = await service
    .from('admins')
    .update({
      role:                 newRole,
      // A new role starts from its own defaults; old exceptions must not carry over
      permissions:          grantablePermissions(newRole, actor),
      last_role_changed_at: new Date().toISOString(),
      last_role_changed_by: actor.id,
    })
    .eq('id', adminId)

  if (updateErr) {
    console.error('[rbac/role] Update failed:', updateErr.message)
    return NextResponse.json({ error: 'Failed to update role.' }, { status: 500 })
  }

  // Audit log
  await appendAuditLog({
    tenant_id:      target.tenant_id,
    actor_admin_id: actor.id,
    actor_type:     actor.role === 'superadmin' ? 'superadmin' : 'admin',
    action_type:    'admin_role_changed',
    target_type:    'admin',
    target_id:      adminId,
    target_label:   target.name ?? target.email ?? adminId,
    metadata: {
      previous_role: previousRole,
      new_role:      newRole,
    },
  })

  return NextResponse.json({ success: true, adminId, role: newRole })
}
