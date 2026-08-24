// lib/tenantHelper.ts
import type { AdminRecord } from '@/lib/requireAdmin'

/**
 * Utility to resolve the tenantId for a given admin record.
 * Superadmins MUST explicitly pass a requestedTenantId to mutate records.
 */
export async function getAdminTenantId(
  admin: AdminRecord, 
  requestedTenantId?: string
): Promise<string> {
  if (admin.role !== 'superadmin') {
    if (!admin.tenant_id) throw new Error('Admin account is missing a critical tenant_id assignment.')
    return admin.tenant_id
  }

  // Superadmin boundary enforcement: Do not allow random fallbacks.
  if (!requestedTenantId) {
    throw new Error('Superadmin Operations Error: You must explicitly provide a requestedTenantId to perform this action.')
  }

  return requestedTenantId
}