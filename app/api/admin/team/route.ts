// app/api/admin/team/route.ts
// GET — returns all admins visible to the current actor.
// Superadmin sees all; owner_admin sees their own tenant only.
// Requires can_manage_admins permission.

import { NextResponse }     from 'next/server'
import { createClient }     from '@supabase/supabase-js'
import { requireAdmin }     from '@/lib/requireAdmin'
import { hasPermission, isRoleAtLeast, resolvePermissions, rolePermissions } from '@/lib/rbac'

const serviceSupabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
)

export async function GET() {
  const { admin: actor, error } = await requireAdmin()
  if (error || !actor) {
    return NextResponse.json({ error: error ?? 'Unauthorized' }, { status: 401 })
  }

  if (!hasPermission(actor.role, 'can_manage_admins', actor.permissions)) {
    return NextResponse.json({ error: 'Forbidden: requires can_manage_admins.' }, { status: 403 })
  }

  let query = serviceSupabase
    .from('admins')
    .select(
      'id, name, email, role, is_active, tenant_id, last_role_changed_at, permissions'
    )
    .order('role', { ascending: true })
    .order('name', { ascending: true })

  // Tenant isolation: non-superadmins see only their own tenant
  if (!isRoleAtLeast(actor.role, 'superadmin') && actor.tenant_id) {
    query = query.eq('tenant_id', actor.tenant_id)
  }

  const { data, error: fetchErr } = await query

  if (fetchErr) {
    console.error('[admin/team] Fetch failed:', fetchErr.message)
    return NextResponse.json({ error: 'Failed to load admin team.' }, { status: 500 })
  }

  // Send what each admin can actually do, plus the role defaults to compare against
  return NextResponse.json((data ?? []).map(a => ({
    ...a,
    permissions:   resolvePermissions(a.role, a.permissions ?? {}),
    role_defaults: rolePermissions(a.role),
  })))
}
