// GET /api/announcements — public. Active urgent announcements for the signed-in user's
// institute, or for the public website when nobody is signed in.
import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { getRequestTenantId } from '@/lib/tenantConfig'
import { featureBlocked } from '@/lib/tenantAccess'

export const dynamic = 'force-dynamic'

export async function GET() {
  const service = createServiceClient()
  const tenantId = await getRequestTenantId()
  if (!tenantId || await featureBlocked(service, tenantId, 'announcements')) return NextResponse.json({ data: [] })

  const { data, error } = await service
    .from('urgent_announcements')
    .select('id, title, body, severity, target, is_dismissible, expires_at')
    .eq('tenant_id', tenantId)
    .eq('is_active', true)
    .or('expires_at.is.null,expires_at.gt.' + new Date().toISOString())
    .order('created_at', { ascending: false })

  if (error) console.error('[announcements]', error.message)
  return NextResponse.json({ data: data ?? [] })
}
