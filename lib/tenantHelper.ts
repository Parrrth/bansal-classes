// lib/tenantHelper.ts
// Utility to resolve the tenantId for a given admin record.
// Superadmins can pass a tenantId via header/query; all others use their own.

import { createClient } from '@supabase/supabase-js'
import type { AdminRecord } from '@/lib/requireAdmin'

export async function getAdminTenantId(admin: AdminRecord): Promise<string> {
  if (admin.role !== 'superadmin') {
    if (!admin.tenant_id) throw new Error('Admin has no tenant_id')
    return admin.tenant_id
  }

  // Superadmin: fall back to the first tenant in the system
  // (extend later to support header-based tenant switching)
  const sb = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
  const { data } = await sb
    .from('tenant_settings')
    .select('id')
    .order('created_at')
    .limit(1)
    .single()

  if (!data) throw new Error('No tenant found')
  return data.id
}
