// app/(public)/[slug]/page.tsx
// Step 4: Public CMS page renderer.
// Any slug that has a published CMS page in the DB is served here.
//
// ✅ React Server Component — no 'use client' directive.
// ✅ ISR: revalidate = 60  (edits go live within ~1 min, no full rebuild)
// ✅ generateStaticParams: pre-generates all known published slugs at build
//    time so ISR works correctly without a cold-start 404 flash.
//
// NEXT.JS 15 NOTE:
//   In Next.js 15 the `params` prop is a Promise and MUST be awaited before
//   accessing its properties. Using `params.slug` directly (without await)
//   throws: "params should be awaited before using its properties".
//   Both generateMetadata() and the page component await params below.

import { notFound } from 'next/navigation'
import { createClient } from '@supabase/supabase-js'
import BlockRenderer from '@/components/cms/BlockRenderer'
import type { CmsBlock } from '@/lib/cms/blockTypes'
import type { CmsPage, CmsPageVersion } from '@/lib/cms/types'
import type { Metadata } from 'next'

// ── Anon Supabase client ──────────────────────────────────────────────────────
// Safe for public reads. RLS on cms_pages restricts anon SELECTs to
// rows where status = 'published', so drafts are never exposed.
function anonClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

// ── Tenant resolver ───────────────────────────────────────────────────────────
// Single-tenant: always picks the earliest-created tenant row.
// Extend here for multi-tenant (resolve via hostname / subdomain).
async function getFirstTenant(): Promise<{
  id: string
  primary_color: string
  secondary_color: string
} | null> {
  const sb = anonClient()
  // ascending: true (default) = oldest first = the original tenant row
  const { data } = await sb
    .from('tenant_settings')
    .select('id, primary_color, secondary_color')
    .order('created_at', { ascending: true })
    .limit(1)
    .single()
  return data ?? null
}

// ── Page data fetcher ─────────────────────────────────────────────────────────
interface PageData {
  page: CmsPage
  version: CmsPageVersion
  blocks: CmsBlock[]
  primaryColor: string
  secondaryColor: string
}

async function getPublicPage(slug: string): Promise<PageData | null> {
  const tenant = await getFirstTenant()
  if (!tenant) return null

  const sb = anonClient()

  const { data: row, error } = await sb
    .from('cms_pages')
    .select(`
      *,
      current_version:cms_page_versions!cms_pages_current_version_id_fkey(*)
    `)
    .eq('tenant_id', tenant.id)
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle()

  // Distinguish a Supabase/RLS error from a simple "not found" so we can
  // debug production issues without silently swallowing errors.
  if (error) {
    console.error('[CMS] getPublicPage error for slug:', slug, error.message)
    return null
  }
  if (!row) return null

  const version = (row as CmsPage & { current_version: CmsPageVersion | null }).current_version
  if (!version) return null

  // content_json is stored as JSONB in Postgres and arrives as a parsed JS
  // value. The Array.isArray guard makes the cast to CmsBlock[] safe at
  // runtime even if the DB somehow contains a non-array value.
  const blocks: CmsBlock[] = Array.isArray(version.content_json)
    ? (version.content_json as CmsBlock[])
    : []

  return {
    page:          row as CmsPage,
    version,
    blocks,
    primaryColor:  tenant.primary_color   ?? '#01696f',
    secondaryColor: tenant.secondary_color ?? '#059669',
  }
}

// ── generateStaticParams ──────────────────────────────────────────────────────
// Pre-generates all currently-published slugs at build time.
// ISR (revalidate = 60) keeps them fresh after deployment.
// New slugs published after build are served on-demand and then cached.
export async function generateStaticParams() {
  const tenant = await getFirstTenant()
  if (!tenant) return []

  const sb = anonClient()
  const { data: pages } = await sb
    .from('cms_pages')
    .select('slug')
    .eq('tenant_id', tenant.id)
    .eq('status', 'published')
    .order('sort_order')

  return (pages ?? []).map(p => ({ slug: p.slug }))
}

// ── Metadata (per-page SSR SEO) ───────────────────────────────────────────────
// NEXT.JS 15: params is a Promise — must be awaited.
export async function generateMetadata(
  { params }: { params: Promise<{ slug: string }> }
): Promise<Metadata> {
  const { slug } = await params
  const data = await getPublicPage(slug)
  if (!data) return { title: 'Page Not Found' }

  return {
    title:       data.page.seo_title       ?? data.page.title,
    description: data.page.seo_description ?? undefined,
    openGraph:   data.page.og_image_url
      ? { images: [{ url: data.page.og_image_url }] }
      : undefined,
  }
}

// ── Page Component ────────────────────────────────────────────────────────────
// NEXT.JS 15: params is a Promise — must be awaited.
export default async function PublicCmsPage(
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params
  const data = await getPublicPage(slug)

  if (!data) notFound()

  const { page, blocks, primaryColor, secondaryColor } = data!

  return (
    <main className="min-h-screen bg-white">
      {/* Accessible hidden h1 for screen readers and pages without a Hero block */}
      <h1 className="sr-only">{page.seo_title ?? page.title}</h1>

      <BlockRenderer
        blocks={blocks}
        primaryColor={primaryColor}
        secondaryColor={secondaryColor}
        showHidden={false}
      />
    </main>
  )
}

// ISR: revalidate every 60 seconds.
// Published edits propagate to visitors within ~1 minute without a full redeploy.
export const revalidate = 60
