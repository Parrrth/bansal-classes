// lib/publicTenant.ts
// Resolves which institute an unauthenticated public request belongs to.
// Server-side only — pass a service-role client.
import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Tenant that owns the public website. Uses the same rule as the public CMS
 * pages (app/(public)/[slug]/page.tsx): the oldest tenant_settings row.
 */
export async function getPublicTenantId(service: SupabaseClient): Promise<string | null> {
  const { data, error } = await service
    .from('tenant_settings')
    .select('id')
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle()

  if (error) {
    console.error('[getPublicTenantId]', error.message)
    return null
  }
  return data?.id ?? null
}
