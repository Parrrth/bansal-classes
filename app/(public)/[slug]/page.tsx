// app/(public)/[slug]/page.tsx
// Public CMS page renderer.
//
// ✅ React Server Component — no 'use client' directive.
// ✅ Rendered per request, so edits, publishes and deletes show immediately.
//
// NEXT.JS 15 NOTE:
//   params is a Promise and MUST be awaited before accessing its properties.
//
// SLUG FORMAT:
//   The DB stores slugs with a leading slash: '/about', '/faq', '/contact'.
//   Next.js [slug] param strips the leading slash → params gives 'about'.
//   Fix: normalise the incoming slug by prepending '/' before the DB query.
//
// FK JOIN FIX (critical):
//   The PostgREST join hint MUST match the exact FK constraint name in Postgres.
//   Our DB constraint is named: fk_cms_pages_current_version
//   (NOT cms_pages_current_version_id_fkey which was the old wrong name)
//   If the FK hint is wrong, PostgREST silently returns null for the relation
//   and every page 404s even when data exists.
//   SAFETY: We use a two-query approach as a fallback so the FK hint can never
//   silently break the page.

import { notFound } from 'next/navigation'
import { createServiceClient } from '@/lib/supabase/server'
import { getPublicConfig } from '@/lib/tenantConfig'
import BlockRenderer from '@/components/cms/BlockRenderer'
import type { CmsBlock } from '@/lib/cms/blockTypes'
import type { CmsPage, CmsPageVersion } from '@/lib/cms/types'
import type { Metadata } from 'next'

// Settings and tenant come from the same place as the rest of the public site, and every
// query below names the tenant, so row security for anonymous visitors is not relied on.
// ── Slug normaliser ─────────────────────────────────────────────────────────────
// DB stores slugs as '/about'. Next.js [slug] param gives 'about'.
// Always query with a leading slash so the pattern matches.
function normaliseSlug(raw: string): string {
  return raw.startsWith('/') ? raw : `/${raw}`
}

// ── Page data fetcher ──────────────────────────────────────────────────────────
interface PageData {
  page: CmsPage
  version: CmsPageVersion
  blocks: CmsBlock[]
  primaryColor: string
  secondaryColor: string
}

async function getPublicPage(rawSlug: string): Promise<PageData | null> {
  const tenant = await getPublicConfig() as { id: string | null; primary_color: string | null; secondary_color: string | null }
  if (!tenant.id) return null

  const sb = createServiceClient()
  const slug = normaliseSlug(rawSlug)

  // ── Step 1: Fetch the cms_page row ──────────────────────────────────────────
  // TWO-QUERY approach: avoids PostgREST FK-hint brittleness entirely.
  // Step 1 fetches the page (and its current_version_id).
  // Step 2 fetches the version directly by that ID.
  // This is more robust than relying on the exact FK hint name.
  const { data: pageRow, error: pageErr } = await sb
    .from('cms_pages')
    .select('*')
    .eq('tenant_id', tenant.id)
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle()

  if (pageErr) {
    console.error('[CMS] cms_pages query error for slug:', slug, pageErr.message)
    return null
  }
  if (!pageRow) {
    console.warn('[CMS] No published page found for slug:', slug)
    return null
  }

  const page = pageRow as CmsPage

  if (!page.current_version_id) {
    console.warn('[CMS] Page has no current_version_id for slug:', slug)
    return null
  }

  // ── Step 2: Fetch the version row directly by ID ────────────────────────────
  const { data: versionRow, error: versionErr } = await sb
    .from('cms_page_versions')
    .select('*')
    .eq('id', page.current_version_id)
    .eq('tenant_id', tenant.id)
    .maybeSingle()

  if (versionErr) {
    console.error('[CMS] cms_page_versions query error for slug:', slug, versionErr.message)
    return null
  }
  if (!versionRow) {
    console.warn('[CMS] Version row not found for version_id:', page.current_version_id, 'slug:', slug)
    return null
  }

  const version = versionRow as CmsPageVersion

  const blocks: CmsBlock[] = Array.isArray(version.content_json)
    ? (version.content_json as CmsBlock[])
    : []

  return {
    page,
    version,
    blocks,
    primaryColor:   tenant.primary_color  ?? '#01696f',
    secondaryColor: tenant.secondary_color ?? '#059669',
  }
}

// ── Metadata ──────────────────────────────────────────────────────────────────
export async function generateMetadata(
  { params }: { params: Promise<{ slug: string }> }
): Promise<Metadata> {
  const { slug } = await params
  const data = await getPublicPage(slug)
  if (!data) return { title: 'Page Not Found' }

  const { page } = data
  const config = await getPublicConfig() as { name: string | null; tagline: string | null; seo_description: string | null; og_image_url: string | null }
  const title = page.seo_title || page.title
  const description = page.seo_description || config.seo_description || config.tagline || undefined
  const image = page.og_image_url || config.og_image_url
  const images = image ? [image] : undefined
  const url = normaliseSlug(page.slug)

  // openGraph and twitter replace the layout's versions whole, so each one is given in full
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { siteName: config.name || undefined, title, description, url, images },
    twitter: { card: 'summary_large_image', title, description, images },
  }
}

// ── Page Component ────────────────────────────────────────────────────────────────
export default async function PublicCmsPage(
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params
  const data = await getPublicPage(slug)

  if (!data) notFound()

  const { page, blocks, primaryColor, secondaryColor } = data!

  return (
    <main className="min-h-screen bg-white page-bg">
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

// Render on every request. The root not-found page reads cookies, so this route
// cannot be static: it returned a 500 whenever no page was published at build time.
export const dynamic = 'force-dynamic'
