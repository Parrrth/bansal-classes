import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/requireAdmin'
import { createServiceClient } from '@/lib/supabase/server'
import { getPublicTenantId } from '@/lib/tenantConfig'

export async function GET() {
  try {
    const { admin, error: authError } = await requireAdmin()
    if (!admin) return NextResponse.json({ error: authError }, { status: authError === 'Unauthorized' ? 401 : 403 })

    const service = createServiceClient()
    // Only a superadmin with no institute of their own falls back to the one being visited
    const tenantId = admin.tenant_id ?? (admin.role === 'superadmin' ? await getPublicTenantId() : null)
    if (!tenantId) return NextResponse.json({ error: 'This account is not assigned to an institute.' }, { status: 400 })

    const { data, error } = await service.from('tenant_settings').select('*').eq('id', tenantId).maybeSingle()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    if (!data) return NextResponse.json({ error: 'Settings not initialised. Please contact your system administrator.' }, { status: 404 })
    return NextResponse.json(data)
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('[get-settings] unexpected:', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
