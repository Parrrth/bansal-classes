// app/api/admin/cms/[pageId]/route.ts
// GET /api/admin/cms/:pageId          — returns page + current version content
// GET /api/admin/cms/:pageId?versions=true — also returns version history list

import { NextRequest, NextResponse } from 'next/server'
import { requireRole } from '@/lib/requireAdmin'
import { getCmsPage, getPageVersions } from '@/lib/cms/cmsData'
import { getAdminTenantId } from '@/lib/tenantHelper'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ pageId: string }> }
) {
  const { pageId } = await params

  const { admin, error } = await requireRole('read_only')
  if (error || !admin) return NextResponse.json({ error: error ?? 'Unauthorized' }, { status: 403 })

  try {
    const tenantId = await getAdminTenantId(admin)
    const page = await getCmsPage(tenantId, pageId)
    if (!page) return NextResponse.json({ error: 'Page not found' }, { status: 404 })

    const includeVersions = req.nextUrl.searchParams.get('versions') === 'true'
    const versions = includeVersions ? await getPageVersions(pageId) : undefined

    return NextResponse.json({
      page,
      version: page.current_version ?? null,
      ...(versions !== undefined ? { versions } : {}),
    })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Server error' }, { status: 500 })
  }
}
