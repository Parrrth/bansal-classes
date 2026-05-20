// app/sitemap.ts
// Dynamically generated sitemap — only public-facing routes are listed.
// CMS pages from the DB are included so institute custom pages get indexed.
// Dashboard, portal, admin, and API routes are excluded (also blocked in robots.txt).

import type { MetadataRoute } from 'next'
import { createClient } from '@/lib/supabase/server'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl =
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000')

  // Static public routes
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 1,
    },
  ]

  // Dynamic CMS pages
  let cmsRoutes: MetadataRoute.Sitemap = []
  try {
    const supabase = await createClient()
    const { data: pages } = await supabase
      .from('cms_pages')
      .select('slug, updated_at')
      .eq('is_published', true)

    if (pages) {
      cmsRoutes = pages.map((page) => ({
        url: `${baseUrl}/${page.slug}`,
        lastModified: new Date(page.updated_at),
        changeFrequency: 'weekly' as const,
        priority: 0.7,
      }))
    }
  } catch {
    // If DB is unavailable during build, skip CMS pages gracefully
  }

  return [...staticRoutes, ...cmsRoutes]
}
