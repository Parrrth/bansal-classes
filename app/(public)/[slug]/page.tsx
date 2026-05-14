// app/(public)/[slug]/page.tsx
// Step 4: Public CMS page renderer.
// Reads the published content_json for any slug from cms_pages and renders
// it with BlockRenderer. Falls back to 404 if not published or not found.
//
// This is a Server Component — it runs at request time (or ISR) and never
// sends Supabase service-role credentials to the browser.
//
// Slugs that match other static segments (/portal, /admin, /login, /api)
// are caught by their own routes first — this route only handles dynamic
// public marketing slugs (e.g. /about, /faq, /contact).

import { notFound } from 'next/navigation'
import BlockRenderer from '@/components/cms/BlockRenderer'
import { getPublishedContent } from '@/lib/cms/cmsData'
import { createClient } from '@supabase/supabase-js'
import type { Metadata } from 'next'

// Resolve the tenant for public (unauthenticated) SSR.
// We use the first tenant_settings row (single-tenant setup).
async function getDefaultTenantId(): Promise<{ id: string; primary_color: string | null; secondary_color: string | null } | null> {
  const sb = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
  const { data } = await sb
    .from('tenant_settings')
    .select('id, primary_color, secondary_color')
    .limit(1)
    .single()
  return data ?? null
}

interface Props {
  params: { slug: string }
}

// Generate metadata from the CMS page's SEO fields
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const tenant = await getDefaultTenantId()
  if (!tenant) return {}
  const result = await getPublishedContent(tenant.id, params.slug)
  if (!result) return {}
  return {
    title:       result.page.seo_title       ?? result.page.title,
    description: result.page.seo_description ?? undefined,
    openGraph:   result.page.og_image_url
      ? { images: [result.page.og_image_url] }
      : undefined,
  }
}

export default async function PublicCmsPage({ params }: Props) {
  const tenant = await getDefaultTenantId()
  if (!tenant) notFound()

  const result = await getPublishedContent(tenant.id, params.slug)
  if (!result) notFound()

  const primaryColor   = tenant.primary_color   ?? '#01696f'
  const secondaryColor = tenant.secondary_color ?? '#059669'

  return (
    <main>
      <BlockRenderer
        blocks={result.blocks}
        primaryColor={primaryColor}
        secondaryColor={secondaryColor}
      />
    </main>
  )
}
