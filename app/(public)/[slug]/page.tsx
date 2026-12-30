// app/(public)/[slug]/page.tsx
// Public CMS page renderer.
//
// ✅ React Server Component — no 'use client' directive.
// ✅ Rendered per request, so edits, publishes and deletes show immediately.
//
// NEXT.JS 15 NOTE:
//   params is a Promise and MUST be awaited before accessing its properties.
//
// PREVIEW:
//   /faq?preview=1 shows a signed-in admin the newest saved version of their own institute's page,
//   published or not. /faq?preview=<version id> shows one version. Anyone else gets the live page.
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

import { cache } from 'react'
import { notFound } from 'next/navigation'
import { Eye } from 'lucide-react'
import { createServiceClient } from '@/lib/supabase/server'
import { getPublicConfig, getRequestConfig } from '@/lib/tenantConfig'
import { requireAdmin } from '@/lib/requireAdmin'
import { getVersionContent } from '@/lib/cms/cmsData'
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

// ── Admin preview ──────────────────────────────────────────────────────────────
interface Preview {
  page: CmsPage
  version: CmsPageVersion | null
  blocks: CmsBlock[]
  primaryColor: string
  secondaryColor: string
}

const getPreview = cache(async (rawSlug: string, versionId: string | undefined): Promise<Preview | null> => {
  const { admin } = await requireAdmin()
  if (!admin?.tenant_id) return null

  const { data, error } = await createServiceClient()
    .from('cms_pages').select('*').eq('tenant_id', admin.tenant_id).eq('slug', normaliseSlug(rawSlug)).maybeSingle()
  if (error) throw new Error(`CMS preview: ${error.message}`)
  if (!data) return null

  const page = data as CmsPage
  const version = await getVersionContent(admin.tenant_id, page.id, versionId)
  if (versionId && !version) return null
  const config = await getRequestConfig() as { primary_color: string | null; secondary_color: string | null }
  return {
    page,
    version,
    blocks: Array.isArray(version?.content_json) ? version.content_json : [],
    primaryColor:   config.primary_color   ?? '#01696f',
    secondaryColor: config.secondary_color ?? '#059669',
  }
})

type PageProps = { params: Promise<{ slug: string }>; searchParams: Promise<{ preview?: string | string[] }> }

/** The preview asked for in the address, or null when there is none or the visitor may not see it. */
async function requestedPreview({ params, searchParams }: PageProps): Promise<Preview | null> {
  const { preview } = await searchParams
  if (typeof preview !== 'string') return null
  const isVersionId = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(preview)
  return getPreview((await params).slug, isVersionId ? preview : undefined)
}

// ── Metadata ──────────────────────────────────────────────────────────────────
export async function generateMetadata(props: PageProps): Promise<Metadata> {
  const preview = await requestedPreview(props)
  if (preview) return { title: `Preview: ${preview.page.title}`, robots: { index: false, follow: false } }

  const { slug } = await props.params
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
export default async function PublicCmsPage(props: PageProps) {
  const preview = await requestedPreview(props)
  const data = preview ?? await getPublicPage((await props.params).slug)

  if (!data) notFound()

  const { page, blocks, primaryColor, secondaryColor } = data

  return (
    <>
    {preview && <PreviewBar page={preview.page} version={preview.version} />}
    <main className="min-h-screen bg-white page-bg">
      <h1 className="sr-only">{page.seo_title ?? page.title}</h1>
      <BlockRenderer
        blocks={blocks}
        primaryColor={primaryColor}
        secondaryColor={secondaryColor}
        showHidden={false}
      />
    </main>
    </>
  )
}

function PreviewBar({ page, version }: Pick<Preview, 'page' | 'version'>) {
  const live = page.status === 'published' && !!version && version.id === page.current_version_id
  return (
    <div role="status" className={`sticky top-0 z-50 flex items-center justify-center gap-2 px-4 py-2 text-center text-xs font-medium text-white ${live ? 'bg-emerald-700' : 'bg-amber-700'}`}>
      <Eye size={14} className="flex-shrink-0" />
      {live
        ? 'Preview: this version is live on your website.'
        : 'Preview: visitors cannot see this version. Publish it to make it live.'}
    </div>
  )
}

// Render on every request. The root not-found page reads cookies, so this route
// cannot be static: it returned a 500 whenever no page was published at build time.
export const dynamic = 'force-dynamic'
