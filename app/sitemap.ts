// app/sitemap.ts
// Public pages for search engines: the home page plus this institute's published CMS pages.
import type { MetadataRoute } from 'next'
import { createServiceClient } from '@/lib/supabase/server'
import { getPublicTenantId } from '@/lib/publicTenant'
import { siteUrl } from '@/lib/tenantConfig'

export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl()
  const service = createServiceClient()
  const tenantId = await getPublicTenantId(service)
  const { data } = tenantId
    ? await service.from('cms_pages').select('slug, updated_at').eq('tenant_id', tenantId).eq('status', 'published')
    : { data: [] }

  return [
    { url: base, lastModified: new Date(), changeFrequency: 'weekly', priority: 1 },
    ...(data ?? []).map((p: { slug: string; updated_at: string }) => ({
      url: `${base}/${p.slug.replace(/^\//, '')}`, // slugs are stored with a leading slash
      lastModified: new Date(p.updated_at),
      changeFrequency: 'weekly' as const,
      priority: 0.6,
    })),
  ]
}
