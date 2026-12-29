// lib/tenantHelper.ts
import type { AdminRecord } from '@/lib/requireAdmin'

/** The institute an admin works in: always their own, superadmins included. */
export async function getAdminTenantId(admin: AdminRecord): Promise<string> {
  if (!admin.tenant_id) throw new Error('This admin account is not assigned to an institute.')
  return admin.tenant_id
}
