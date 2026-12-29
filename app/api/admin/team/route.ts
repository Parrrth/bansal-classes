// app/api/admin/team/route.ts — admins with can_manage_admins, always inside their own institute
// GET  — every admin of the institute
// POST — { name, email, role } adds an admin and emails them a temporary password
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requirePermission } from '@/lib/requireAdmin'
import { createServiceClient } from '@/lib/supabase/server'
import { canAssignRole, grantablePermissions, noPermissions, resolvePermissions, rolePermissions } from '@/lib/rbac'
import { loginEmail, validationMessage } from '@/lib/validation'
import { appendAuditLog } from '@/lib/auditLog'
import { mailConfigured } from '@/lib/mailer'
import { createAdmin, MAIL_NOT_READY } from '@/lib/adminAccounts'

const fail = (status: number, error: string) => NextResponse.json({ error }, { status })

export async function GET() {
  const { admin: actor, error, status } = await requirePermission('can_manage_admins')
  if (!actor) return fail(status, error)

  const { data, error: fetchErr } = await createServiceClient()
    .from('admins')
    .select('id, name, email, role, is_active, must_change_password, last_role_changed_at, permissions')
    .eq('tenant_id', actor.tenant_id)
    .order('name', { ascending: true })
  if (fetchErr) {
    console.error('[admin/team] Fetch failed:', fetchErr.message)
    return fail(500, 'Failed to load admin team.')
  }

  // Send what each admin can actually do, plus the role defaults to compare against
  return NextResponse.json(data.map(a => ({
    ...a,
    permissions:   a.is_active ? resolvePermissions(a.role, a.permissions ?? {}) : noPermissions(),
    role_defaults: rolePermissions(a.role),
  })))
}

const NewAdmin = z.object({
  name: z.string('Name is required.').trim().min(1, 'Name is required.').max(120, 'Name is too long.'),
  email: loginEmail(),
  role: z.enum(['owner_admin', 'content_admin', 'ops_admin', 'read_only'], 'Choose a valid role.'),
})

export async function POST(req: NextRequest) {
  try {
    const { admin: actor, error, status } = await requirePermission('can_manage_admins')
    if (!actor) return fail(status, error)
    if (!actor.tenant_id) return fail(400, 'Your account is not assigned to an institute.')

    const parsed = NewAdmin.safeParse(await req.json().catch(() => null))
    if (!parsed.success) return fail(400, validationMessage(parsed.error))
    const { name, email, role } = parsed.data
    if (!canAssignRole(actor.role, role)) return fail(403, 'You can only add admins with a role below yours.')
    if (!mailConfigured()) return fail(503, MAIL_NOT_READY)

    const created = await createAdmin(createServiceClient(), {
      tenantId: actor.tenant_id, name, email, role, permissions: grantablePermissions(role, actor),
    })
    if (!created.ok) return fail(created.status, created.error)

    await appendAuditLog({
      tenant_id: actor.tenant_id, actor_admin_id: actor.id, actor_type: actor.role === 'superadmin' ? 'superadmin' : 'admin',
      action_type: 'admin_created', target_type: 'admin', target_id: created.id, target_label: name, metadata: { email, role },
    })
    return NextResponse.json({ success: true, emailSent: created.emailSent }, { status: 201 })
  } catch (err) {
    console.error('[admin/team]', err)
    return fail(500, 'Internal server error.')
  }
}
