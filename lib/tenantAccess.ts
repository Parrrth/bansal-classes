// lib/tenantAccess.ts
// Server-side checks shared by API routes. Pass a service-role client.
import type { SupabaseClient } from '@supabase/supabase-js'
import { FEATURE_LABELS, isFeatureOn, type FeatureKey } from '@/lib/features'

type Blocked = { error: string; status: 403 | 503 }

/** Refuses a request for a feature the institute has switched off. */
export async function featureBlocked(service: SupabaseClient, tenantId: string | null, feature: FeatureKey): Promise<Blocked | null> {
  if (!tenantId) return null
  const { data } = await service.from('tenant_settings').select(`feature_${feature}`).eq('id', tenantId).maybeSingle()
  return isFeatureOn(data as Record<string, boolean> | null, feature)
    ? null
    : { error: `${FEATURE_LABELS[feature]} is turned off for this institute.`, status: 403 }
}

/** For student routes: refuses during maintenance, and when the feature is switched off. */
export async function studentBlocked(service: SupabaseClient, tenantId: string, feature?: FeatureKey): Promise<Blocked | null> {
  const { data } = await service.from('tenant_settings').select('*').eq('id', tenantId).maybeSingle()
  if (data?.maintenance_mode)
    return { error: data.maintenance_message || 'The portal is under maintenance. Please check back soon.', status: 503 }
  return feature && !isFeatureOn(data, feature)
    ? { error: `${FEATURE_LABELS[feature]} is turned off for this institute.`, status: 403 }
    : null
}

/** True when every id exists in the table and belongs to the institute. */
export async function ownsAll(
  service: SupabaseClient, table: 'students' | 'batches' | 'exams' | 'subjects', ids: string[], tenantId: string | null,
): Promise<boolean> {
  const unique = [...new Set(ids)]
  if (!tenantId || unique.some(id => !id)) return false
  // In groups, so a long list does not overflow the request URL
  for (let i = 0; i < unique.length; i += 100) {
    const group = unique.slice(i, i + 100)
    const { data } = await service.from(table).select('id').in('id', group).eq('tenant_id', tenantId)
    if ((data ?? []).length !== group.length) return false
  }
  return true
}
