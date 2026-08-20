// app/(public)/[slug]/page.tsx
// Public CMS page renderer.
//
// ✅ React Server Component — no 'use client' directive.
// ✅ ISR: revalidate = 60  (edits go live within ~1 min, no full rebuild)
// ✅ generateStaticParams: pre-generates all known published slugs at build
//    time so ISR works correctly without a cold-start 404 flash.
//
// NEXT.JS 15 NOTE:
//   params is a Promise and MUST be awaited before accessing its properties.
//
// SLUG FORMAT:
//   The DB stores slugs with a leading slash: '/about', '/faq', '/contact'.
//   Next.js [slug] param strips the leading slash → params gives 'about'.
//   Fix: normalise the incoming slug by prepending '/' before the DB query.
//   generateStaticParams strips the leading slash so Next.js route gen works.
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
import { createClient } from '@supabase/supabase-js'
import BlockRenderer from '@/components/cms/BlockRenderer'
import type { CmsBlock } from '@/lib/cms/blockTypes'
import type { CmsPage, CmsPageVersion } from '@/lib/cms/types'
import type { Metadata } from 'next'

// ── Anon Supabase client ─────────────────────────────────────────────────────
function anonClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co'
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder'
  return createClient(url, key)
}

// ── Tenant resolver ───────────────────────────────────────────────────────────
async function getFirstTenant(): Promise<{
  id: string
  primary_color: string
  secondary_color: string
} | null> {
  const sb = anonClient()
  try {
    const { data } = await sb
      .from('tenant_settings')
      .select('id, primary_color, secondary_color')
      .order('created_at', { ascending: true })
      .limit(1)
      .single()
    return data ?? null
  } catch {
    return null
  }
}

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
  const tenant = await getFirstTenant()
  if (!tenant) return null

  const sb = anonClient()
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

// ── generateStaticParams ───────────────────────────────────────────────────────────
// Return slugs WITHOUT leading slash so Next.js maps them correctly to
// the [slug] segment (i.e. 'about' → /about, NOT '//about').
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

  return (pages ?? []).map((p: { slug: string }) => ({
    // Strip leading '/' so Next.js gets 'about', 'faq', 'contact' etc.
    slug: p.slug.replace(/^\//, ''),
  }))
}

// ── Metadata ──────────────────────────────────────────────────────────────────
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

// ── Page Component ────────────────────────────────────────────────────────────────
export default async function PublicCmsPage(
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params
  const data = await getPublicPage(slug)

  if (!data) notFound()

  const { page, blocks, primaryColor, secondaryColor } = data!

  return (
    <main className="min-h-screen bg-white">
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
export const revalidate = 60
