// app/api/admin/cms/[pageId]/preview/route.ts
// Returns the latest draft (or published) content_json for the preview route.
// Auth: requires active admin session (server-side Supabase client).
//
// FIX: removed `import type { Database } from '@/types/supabase'` — that file
// does not exist in this project. We use requireAdmin (which already creates
// an authenticated server client) to check the session, then a service-role
// client (from cmsData helpers) to fetch CMS data. No Database generic needed.

import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/requireAdmin'
import { getCmsPage, getPageVersions } from '@/lib/cms/cmsData'
import { getAdminTenantId } from '@/lib/tenantHelper'

export async function GET(
  _req: Request,
  { params }: { params: { pageId: string } }
) {
  // requireAdmin handles cookie-based auth and returns the admin row
  const { admin, error } = await requireAdmin()
  if (error || !admin) return NextResponse.json({ error: error ?? 'Unauthorized' }, { status: 401 })

  try {
    const tenantId = await getAdminTenantId(admin)

    // Fetch the CMS page metadata
    const page = await getCmsPage(tenantId, params.pageId)
    if (!page) return NextResponse.json({ error: 'Page not found' }, { status: 404 })

    // Fetch the latest version (draft or published — preview shows the most recent)
    const versions = await getPageVersions(params.pageId, 1)
    const version = versions[0] ?? null

    return NextResponse.json({ page, version })
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : 'Server error' },
      { status: 500 }
    )
  }
}
