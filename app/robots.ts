import type { MetadataRoute } from 'next'
import { siteUrl } from '@/lib/tenantConfig'

export const dynamic = 'force-dynamic'

export default async function robots(): Promise<MetadataRoute.Robots> {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/portal', '/login', '/register', '/dashboard/', '/admin/', '/auth/', '/api/', '/reset-password', '/maintenance'],
    },
    sitemap: `${await siteUrl()}/sitemap.xml`,
  }
}
