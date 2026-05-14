// app/api/admin/cms/pages/route.ts
// GET /api/admin/cms/pages — list all CMS pages for the tenant

import { NextResponse } from 'next/server'
import { requireRole } from '@/lib/requireAdmin'
import { listCmsPages } from '@/lib/cms/cmsData'
import { getAdminTenantId } from '@/lib/tenantHelper'

export async function GET() {
  const { admin, error } = await requireRole('read_only')
  if (error || !admin) return NextResponse.json({ error: error ?? 'Unauthorized' }, { status: 403 })

  try {
    const tenantId = await getAdminTenantId(admin)
    const pages = await listCmsPages(tenantId)
    return NextResponse.json({ pages })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Failed to load pages' }, { status: 500 })
  }
}
