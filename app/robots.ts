import type { MetadataRoute } from 'next'
import { siteUrl } from '@/lib/tenantConfig'

export const dynamic = 'force-dynamic'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/portal', '/login', '/register', '/dashboard/', '/admin/', '/auth/', '/api/', '/reset-password', '/maintenance'],
    },
    sitemap: `${siteUrl()}/sitemap.xml`,
  }
}
