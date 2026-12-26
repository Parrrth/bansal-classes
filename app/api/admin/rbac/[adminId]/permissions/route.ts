// app/api/admin/rbac/[adminId]/permissions/route.ts
// PATCH — update fine-grained permission overrides for an admin.
// Only owner_admin+ can call this, and only for admins below their rank.

import { NextRequest, NextResponse } from 'next/server'
import { createClient }              from '@supabase/supabase-js'
import { requireRole }               from '@/lib/requireAdmin'
import { canAssignRole, hasPermission, isRoleAtLeast, resolvePermissions, type AdminRole, type PermissionKey } from '@/lib/rbac'
import { appendAuditLog }            from '@/lib/auditLog'

const VALID_PERMISSION_KEYS: PermissionKey[] = [
  'can_edit_cms', 'can_publish_cms', 'can_edit_branding',
  'can_manage_students', 'can_manage_fees', 'can_manage_exams',
  'can_manage_attendance', 'can_manage_timetable', 'can_manage_resources',
  'can_manage_announcements', 'can_manage_admins', 'can_view_audit_logs',
  'can_reset_admin_passwords', 'can_reset_student_passwords',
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
  const { admin: actor, error } = await requireRole('owner_admin', req)
  if (error || !actor) {
    return NextResponse.json({ error: error ?? 'Forbidden' }, { status: 403 })
  }
  if (!hasPermission(actor.role, 'can_manage_admins', actor.permissions ?? {})) {
    return NextResponse.json({ error: 'Forbidden: requires can_manage_admins.' }, { status: 403 })
  }

  const { adminId } = await params

  if (adminId === actor.id) {
    return NextResponse.json({ error: 'You cannot edit your own permissions.' }, { status: 400 })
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

  const { data: target, error: fetchErr } = await serviceSupabase
    .from('admins')
    .select('id, name, email, role, tenant_id, permissions')
    .eq('id', adminId)
    .maybeSingle()

  if (fetchErr || !target) {
    return NextResponse.json({ error: 'Admin not found.' }, { status: 404 })
  }

  if (!isRoleAtLeast(actor.role, 'superadmin') && target.tenant_id !== actor.tenant_id) {
    return NextResponse.json({ error: 'Forbidden: cross-tenant permission change.' }, { status: 403 })
  }

  if (!canAssignRole(actor.role, target.role as AdminRole)) {
    return NextResponse.json(
      { error: `Forbidden: you cannot modify an admin with role '${target.role}'.` },
      { status: 403 }
    )
  }

  const notHeld = Object.keys(overrides).filter(
    k => overrides[k] && !hasPermission(actor.role, k as PermissionKey, actor.permissions ?? {})
  )
  if (notHeld.length > 0) {
    return NextResponse.json({ error: 'You cannot grant a permission you do not have yourself.' }, { status: 403 })
  }

  // Store the complete list, so the database shows exactly what this admin can do
  const mergedPermissions = resolvePermissions(target.role as AdminRole, { ...(target.permissions ?? {}), ...overrides })

  const { error: updateErr } = await serviceSupabase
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
    tenant_id:      actor.tenant_id,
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
