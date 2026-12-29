// app/api/admin/rbac/[adminId]/permissions/route.ts
// PATCH — update fine-grained permission overrides for an admin.
// Needs can_manage_admins, and only works on admins of the same institute with a lower role.

import { NextRequest, NextResponse } from 'next/server'
import { manageAdmin }               from '@/lib/adminAccounts'
import { hasPermission, resolvePermissions, type PermissionKey } from '@/lib/rbac'
import { appendAuditLog }            from '@/lib/auditLog'

const VALID_PERMISSION_KEYS: PermissionKey[] = [
  'can_edit_cms', 'can_publish_cms', 'can_edit_branding',
  'can_manage_students', 'can_manage_fees', 'can_manage_exams',
  'can_manage_attendance', 'can_manage_timetable', 'can_manage_resources',
  'can_manage_announcements', 'can_manage_admins', 'can_view_audit_logs',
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
    return NextResponse.json({ error: 'This admin is suspended and has no permissions. Enable the account first.' }, { status: 409 })
  }

  const body = await req.json().catch(() => null)
  const overrides: Record<string, boolean> | undefined = body?.overrides

  if (!overrides || typeof overrides !== 'object' || Array.isArray(overrides)) {
    return NextResponse.json(
      { error: 'Body must be { overrides: Record<PermissionKey, boolean> }.' },
      { status: 400 }
    )
  }

  const unknownKeys = Object.keys(overrides).filter(
    k => !VALID_PERMISSION_KEYS.includes(k as PermissionKey)
  )
  if (unknownKeys.length > 0) {
    return NextResponse.json(
      { error: `Unknown permission keys: ${unknownKeys.join(', ')}` },
      { status: 400 }
    )
  }

  const invalidValues = Object.entries(overrides).filter(([, v]) => typeof v !== 'boolean')
  if (invalidValues.length > 0) {
    return NextResponse.json(
      { error: 'All permission values must be boolean (true or false).' },
      { status: 400 }
    )
  }

  const notHeld = Object.keys(overrides).filter(
    k => overrides[k] && !hasPermission(actor.role, k as PermissionKey, actor.permissions ?? {})
  )
  if (notHeld.length > 0) {
    return NextResponse.json({ error: 'You cannot grant a permission you do not have yourself.' }, { status: 403 })
  }

  // Store the complete list, so the database shows exactly what this admin can do
  const mergedPermissions = resolvePermissions(target.role, { ...(target.permissions ?? {}), ...overrides })

  const { error: updateErr } = await service
    .from('admins')
    .update({
      permissions:          mergedPermissions,
      last_role_changed_at: new Date().toISOString(),
      last_role_changed_by: actor.id,
    })
    .eq('id', adminId)

  if (updateErr) {
    console.error('[rbac/permissions] Update failed:', updateErr.message)
    return NextResponse.json({ error: 'Failed to update permissions.' }, { status: 500 })
  }

  // FIX: use 'permissions_changed' (correct AuditActionType) not 'admin_role_changed'
  await appendAuditLog({
    tenant_id:      target.tenant_id,
    actor_admin_id: actor.id,
    actor_type:     actor.role === 'superadmin' ? 'superadmin' : 'admin',
    action_type:    'permissions_changed',
    target_type:    'admin',
    target_id:      adminId,
    target_label:   target.name ?? target.email ?? adminId,
    metadata:       { permission_overrides_applied: overrides },
  })

  return NextResponse.json({ success: true, adminId, permissions: mergedPermissions })
}
