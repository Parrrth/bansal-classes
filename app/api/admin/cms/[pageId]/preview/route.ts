// app/api/admin/cms/[pageId]/preview/route.ts
// GET /api/admin/cms/:pageId/preview
// Returns the latest draft (or published) content_json for the preview route.
// Auth: requires active admin session (server-side Supabase client).

import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/requireAdmin'
import { getCmsPage, getPageVersions } from '@/lib/cms/cmsData'
import { getAdminTenantId } from '@/lib/tenantHelper'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ pageId: string }> }
) {
  const { pageId } = await params

  const { admin, error } = await requireAdmin()
  if (error || !admin) return NextResponse.json({ error: error ?? 'Unauthorized' }, { status: 401 })

  try {
    const tenantId = await getAdminTenantId(admin)

    const page = await getCmsPage(tenantId, pageId)
    if (!page) return NextResponse.json({ error: 'Page not found' }, { status: 404 })

    // Fetch the latest version (draft or published — preview shows the most recent)
    const versions = await getPageVersions(pageId, 1)
    const version = versions[0] ?? null

    return NextResponse.json({ page, version })
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : 'Server error' },
      { status: 500 }
    )
  }
}
