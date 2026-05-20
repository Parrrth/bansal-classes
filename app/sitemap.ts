// app/sitemap.ts
// H-5: Dynamic sitemap — generates the XML that search engines use.
// Only public-facing pages are listed.
// CMS pages (/(public)/[slug]) are fetched from the DB so new pages
// auto-appear in the sitemap without code changes.

import { MetadataRoute } from 'next'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl =
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000')

  // Fetch published CMS pages
  let cmsPages: MetadataRoute.Sitemap = []
  try {
    const supabase = await createClient()
    const { data } = await supabase
      .from('cms_pages')
      .select('slug, updated_at')
      .eq('status', 'published')
    cmsPages = (data ?? []).map((p: { slug: string; updated_at: string }) => ({
      url: `${baseUrl}/${p.slug}`,
      lastModified: new Date(p.updated_at),
      changeFrequency: 'weekly',
      priority: 0.6,
    }))
  } catch (_) {
    // Silently skip CMS pages if DB is unavailable during build
  }

  return [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 1.0,
    },
    ...cmsPages,
  ]
}
