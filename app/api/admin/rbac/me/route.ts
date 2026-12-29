// app/api/admin/rbac/me/route.ts
// GET — returns the current admin's resolved permission map.
// Safe to call from client components; returns no other admin's data.

import { NextResponse } from 'next/server'
import { isPlatformOwner, requireAdmin } from '@/lib/requireAdmin'
import { resolvePermissions } from '@/lib/rbac'

export async function GET() {
  const { admin, error } = await requireAdmin()

  if (error || !admin) {
    return NextResponse.json({ error: error ?? 'Unauthorized' }, { status: 401 })
  }

  const permissions = resolvePermissions(admin.role, admin.permissions)

  return NextResponse.json({
    id:          admin.id,
    name:        admin.name,
    email:       admin.email,
    role:        admin.role,
    tenant_id:   admin.tenant_id,
    is_platform_owner: await isPlatformOwner(admin),
    permissions, // fully resolved — client never needs to know the override map
  })
}
