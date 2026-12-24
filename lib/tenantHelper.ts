// lib/tenantHelper.ts
import type { AdminRecord } from '@/lib/requireAdmin'

/**
 * Utility to resolve the tenantId for a given admin record.
 * Superadmins act on requestedTenantId when given, otherwise on the tenant their
 * own admin row is assigned to. A superadmin with neither is rejected — we never
 * guess a tenant.
 */
export async function getAdminTenantId(
  admin: AdminRecord, 
  requestedTenantId?: string
): Promise<string> {
  if (admin.role !== 'superadmin') {
    if (!admin.tenant_id) throw new Error('Admin account is missing a critical tenant_id assignment.')
    return admin.tenant_id
  }

  const tenantId = requestedTenantId || admin.tenant_id
  if (!tenantId) {
    throw new Error('Superadmin Operations Error: this account is not assigned to an institute, so a requestedTenantId is required.')
  }

  return tenantId
}