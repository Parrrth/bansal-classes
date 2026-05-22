// app/api/admin/me/route.ts
// GET /api/admin/me
// Returns the authenticated admin's name, email, and role.
// Used by the admin layout so it can validate auth via the
// service-role-backed requireAdmin() instead of the RLS-subject
// anon-key client query that was causing redirects to /portal.

import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/requireAdmin'

export async function GET() {
  const { admin, error } = await requireAdmin()
  if (error || !admin) {
    return NextResponse.json({ error: error ?? 'Unauthorized' }, { status: 403 })
  }
  return NextResponse.json({
    id:    admin.id,
    name:  admin.name,
    email: admin.email,
    role:  admin.role,
  })
}
