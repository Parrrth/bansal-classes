// app/api/admin/cms/pages/route.ts
// GET  /api/admin/cms/pages  — list all CMS pages for tenant
// POST /api/admin/cms/pages  — create a new custom page

import { NextRequest, NextResponse } from 'next/server'
import { requireRole, requirePermission } from '@/lib/requireAdmin'
import { listCmsPages, createCmsPage } from '@/lib/cms/cmsData'
import { getAdminTenantId } from '@/lib/tenantHelper'

export async function GET() {
  const { admin, error } = await requireRole('read_only')
  if (error || !admin) return NextResponse.json({ error: error ?? 'Unauthorized' }, { status: 403 })

  try {
    const tenantId = await getAdminTenantId(admin)
    const pages = await listCmsPages(tenantId)
    return NextResponse.json({ pages })
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : 'Failed to load pages' },
      { status: 500 }
    )
  }
}

export async function POST(req: NextRequest) {
  const { admin, error } = await requirePermission('can_edit_cms')
  if (error || !admin) return NextResponse.json({ error: error ?? 'Unauthorized' }, { status: 403 })

  try {
    const body = await req.json()
    const title = (body.title ?? '').trim()
    const slug  = (body.slug  ?? '').trim()

    if (!title) return NextResponse.json({ error: 'title is required' }, { status: 400 })
    if (!slug || !slug.startsWith('/')) return NextResponse.json({ error: 'slug must start with /' }, { status: 400 })

    const tenantId = await getAdminTenantId(admin)
    const page = await createCmsPage({ tenantId, title, slug })
    return NextResponse.json({ page }, { status: 201 })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to create page'
    const status = msg.includes('already exists') ? 409 : 500
    return NextResponse.json({ error: msg }, { status })
  }
}
