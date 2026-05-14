// app/api/admin/cms/[pageId]/preview/route.ts
// Returns the latest draft (or published) content_json for the preview route.
// Auth: requires active admin session (server-side Supabase client).

import { NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import type { Database } from '@/types/supabase'

export async function GET(
  _req: Request,
  { params }: { params: { pageId: string } }
) {
  const cookieStore = await cookies()
  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll() } }
  )

  // ── Auth check ────────────────────────────────────────────────────────────
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: admin } = await supabase
    .from('admins')
    .select('id')
    .eq('auth_user_id', user.id)
    .eq('is_active', true)
    .single()
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  // ── Fetch page ────────────────────────────────────────────────────────────
  const { data: page, error: pageErr } = await supabase
    .from('cms_pages')
    .select('id, slug, title, status, current_version_id')
    .eq('id', params.pageId)
    .single()
  if (pageErr || !page) return NextResponse.json({ error: 'Page not found' }, { status: 404 })

  // ── Fetch latest version (prefer draft over published) ────────────────────
  const { data: version } = await supabase
    .from('cms_page_versions')
    .select('id, content_json, created_at, change_summary, is_published_snapshot')
    .eq('page_id', params.pageId)
    .order('created_at', { ascending: false })
    .limit(1)
    .single()

  return NextResponse.json({ page, version: version ?? null })
}
