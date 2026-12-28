// GET /api/admin/superadmin/institutes — superadmin only. Every institute with its web address.
import { NextResponse } from 'next/server'
import { requireRole } from '@/lib/requireAdmin'
import { createServiceClient } from '@/lib/supabase/server'
import { instituteUrl } from '@/lib/tenantConfig'
import { rootDomain } from '@/lib/publicTenant'

export async function GET() {
  const { admin, error } = await requireRole('superadmin')
  if (!admin) return NextResponse.json({ error }, { status: error === 'Unauthorized' ? 401 : 403 })

  const { data, error: dbError } = await createServiceClient()
    .from('tenant_settings').select('id, name, slug').order('created_at', { ascending: true })
  if (dbError) return NextResponse.json({ error: dbError.message }, { status: 500 })

  return NextResponse.json({
    rootDomain: rootDomain(),
    institutes: (data ?? []).map((t, i) => ({
      ...t,
      // Until a domain is set, only the main (oldest) institute can be visited
      url: i === 0 || (rootDomain() && t.slug) ? instituteUrl(t.slug) : null,
    })),
  })
}
