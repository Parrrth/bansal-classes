// app/api/public/cms-nav-slugs/route.ts
// Public (no-auth) API route.
// Returns the list of published CMS page slugs so the client-side landing
// page can show About / FAQ / Contact nav links when those pages exist.
//
// Response: { slugs: string[] }  e.g. { slugs: ['/about', '/contact'] }
//
// Cache: revalidated every 60 seconds (matches ISR revalidate on [slug] page).

import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export const revalidate = 60

function anonClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

export async function GET() {
  try {
    const sb = anonClient()

    // Resolve tenant
    const { data: tenant } = await sb
      .from('tenant_settings')
      .select('id')
      .order('created_at', { ascending: true })
      .limit(1)
      .single()

    if (!tenant) {
      return NextResponse.json({ slugs: [] })
    }

    const { data: pages } = await sb
      .from('cms_pages')
      .select('slug')
      .eq('tenant_id', tenant.id)
      .eq('status', 'published')
      .order('sort_order')

    const slugs = (pages ?? []).map((p: { slug: string }) => p.slug)

    return NextResponse.json(
      { slugs },
      {
        headers: {
          // Allow browsers/CDN to cache for 60s, stale-while-revalidate for another 60s
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=60',
        },
      }
    )
  } catch (err) {
    console.error('[CMS nav slugs]', err)
    return NextResponse.json({ slugs: [] })
  }
}
