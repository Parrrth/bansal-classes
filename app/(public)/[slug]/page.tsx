// app/(public)/[slug]/page.tsx
// Step 4: Public CMS page renderer.
// Any slug that has a published CMS page in the DB is served here.
// This is a React Server Component — no 'use client' directive.
// ISR: revalidates every 60 s so edits go live quickly without a full rebuild.

import { notFound } from 'next/navigation'
import { createClient } from '@supabase/supabase-js'
import BlockRenderer from '@/components/cms/BlockRenderer'
import type { CmsBlock } from '@/lib/cms/blockTypes'
import type { CmsPage, CmsPageVersion } from '@/lib/cms/types'
import type { Metadata } from 'next'

// ── Anon client — safe for public reads; RLS restricts to status='published' ─
function anonClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

// ── Tenant resolver ───────────────────────────────────────────────────────────
// Single-tenant for now; extend later for multi-tenant via domain/subdomain.
async function getFirstTenant(): Promise<{
  id: string
  primary_color: string
  secondary_color: string
} | null> {
  const sb = anonClient()
  const { data } = await sb
    .from('tenant_settings')
    .select('id, primary_color, secondary_color')
    .order('created_at')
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

  // RLS policy on cms_pages only allows anon to SELECT rows where status='published'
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

  if (error || !row) return null

  // The joined version may be null if current_version_id is null
  const version = (row as CmsPage & { current_version: CmsPageVersion | null }).current_version
  if (!version) return null

  const blocks: CmsBlock[] = Array.isArray(version.content_json)
    ? (version.content_json as CmsBlock[])
    : []

  return {
    page:           row as CmsPage,
    version,
    blocks,
    primaryColor:   tenant.primary_color   ?? '#01696f',
    secondaryColor: tenant.secondary_color ?? '#059669',
  }
}

// ── Next.js Metadata (SSR-safe, per-page SEO) ─────────────────────────────────
export async function generateMetadata(
  { params }: { params: { slug: string } }
): Promise<Metadata> {
  const data = await getPublicPage(params.slug)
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
export default async function PublicCmsPage(
  { params }: { params: { slug: string } }
) {
  const data = await getPublicPage(params.slug)

  if (!data) {
    notFound()
  }

  const { page, blocks, primaryColor, secondaryColor } = data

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

// ISR: revalidate every 60 seconds
// Publishes propagate to visitors within ~1 minute without a full redeploy.
export const revalidate = 60
