// app/api/public/cms-nav-slugs/route.ts
// Public (no-auth) API route.
// Returns the published CMS page slugs of the institute being visited, so the client-side
// landing page can show About / FAQ / Contact nav links when those pages exist.
//
// Response: { slugs: string[] }  e.g. { slugs: ['/about', '/contact'] }

import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { getPublicTenantId } from '@/lib/tenantConfig'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const tenantId = await getPublicTenantId()
    if (!tenantId) return NextResponse.json({ slugs: [] })

    const { data: pages, error } = await createServiceClient()
      .from('cms_pages')
      .select('slug')
      .eq('tenant_id', tenantId)
      .eq('status', 'published')
      .order('sort_order')
    if (error) throw new Error(error.message)

    // Not shared-cached: a cache that ignores the host name would mix institutes up
    return NextResponse.json({ slugs: (pages ?? []).map((p: { slug: string }) => p.slug) })
  } catch (err) {
    console.error('[CMS nav slugs]', err)
    return NextResponse.json({ slugs: [] })
  }
}
