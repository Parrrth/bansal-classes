// app/api/admin/rbac/[adminId]/role/route.ts
// PATCH — change an admin's role.
// Only owner_admin+ can call this; actors can only assign roles below their own.

import { NextRequest, NextResponse } from 'next/server'
import { createClient }              from '@supabase/supabase-js'
import { requireRole }               from '@/lib/requireAdmin'
import { canAssignRole, hasPermission, isRoleAtLeast, rolePermissions, type AdminRole } from '@/lib/rbac'
import { appendAuditLog }            from '@/lib/auditLog'

const VALID_ROLES: AdminRole[] = [
  'superadmin', 'owner_admin', 'content_admin', 'ops_admin', 'read_only',
]

const serviceSupabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
)

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ adminId: string }> }
) {
  // Require at least owner_admin
  const { admin: actor, error } = await requireRole('owner_admin', req)
  if (error || !actor) {
    return NextResponse.json({ error: error ?? 'Forbidden' }, { status: 403 })
  }

  if (!hasPermission(actor.role, 'can_manage_admins', actor.permissions ?? {})) {
    return NextResponse.json({ error: 'Forbidden: requires can_manage_admins.' }, { status: 403 })
  }

  const { adminId } = await params
  const body = await req.json().catch(() => null)
  const newRole: AdminRole | undefined = body?.role

  if (!newRole || !VALID_ROLES.includes(newRole)) {
    return NextResponse.json(
      { error: 'Invalid role. Must be one of: ' + VALID_ROLES.join(', ') },
      { status: 400 }
    )
  }

  // Prevent self-role changes
  if (adminId === actor.id) {
    return NextResponse.json({ error: 'You cannot change your own role.' }, { status: 400 })
  }

  // Fetch the target admin
  const { data: target, error: fetchErr } = await serviceSupabase
    .from('admins')
    .select('id, name, email, role, tenant_id, is_active')
    .eq('id', adminId)
    .maybeSingle()

  if (fetchErr || !target) {
    return NextResponse.json({ error: 'Admin not found.' }, { status: 404 })
  }

  // Tenant isolation: owner_admin can only manage admins in their own tenant.
  // Superadmin can manage across tenants.
  if (!isRoleAtLeast(actor.role, 'superadmin') && target.tenant_id !== actor.tenant_id) {
    return NextResponse.json({ error: 'Forbidden: cross-tenant role change.' }, { status: 403 })
  }

  // Role hierarchy check: actor must outrank both current and new role.
  if (!canAssignRole(actor.role, target.role as AdminRole)) {
    return NextResponse.json(
      { error: `Forbidden: you cannot modify an admin with role '${target.role}'.` },
      { status: 403 }
    )
  }
  if (!canAssignRole(actor.role, newRole)) {
    return NextResponse.json(
      { error: `Forbidden: you cannot assign role '${newRole}'.` },
      { status: 403 }
    )
  }

  const previousRole = target.role as AdminRole

  // Apply the role change
  const { error: updateErr } = await serviceSupabase
    .from('admins')
    .update({
      role:                 newRole,
      // A new role starts from its own defaults; old exceptions must not carry over
      permissions:          rolePermissions(newRole),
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
    tenant_id:      actor.tenant_id,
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
