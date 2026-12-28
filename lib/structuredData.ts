// lib/structuredData.ts
// Describes the institute to search engines (schema.org JSON-LD), using only what is saved in Settings.
import { getPublicConfig, siteUrl } from '@/lib/tenantConfig'

/** Absolute http(s) address, or undefined when the saved value is not usable. */
function webUrl(value: unknown, base?: string): string | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined
  try {
    const url = new URL(value.trim(), base)
    return /^https?:$/.test(url.protocol) ? url.href : undefined
  } catch {
    return undefined
  }
}

/** JSON for a <script type="application/ld+json"> tag, or null when there is no institute yet. */
export async function organizationJsonLd(): Promise<string | null> {
  const c = await getPublicConfig()
  if (!c.id) return null
  const base = await siteUrl()
  const text = (v: unknown) => (typeof v === 'string' && v.trim()) || undefined
  const sameAs = [c.instagram_url, c.youtube_url, c.facebook_url].map(u => webUrl(u)).filter(Boolean)
  const json = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'EducationalOrganization',
    '@id': `${base}/#organization`,
    name: text(c.name),
    url: base,
    description: text(c.seo_description) ?? text(c.tagline),
    logo: webUrl(c.logo_url, base),
    image: webUrl(c.og_image_url, base),
    telephone: text(c.phone),
    email: text(c.email),
    address: text(c.address),
    sameAs: sameAs.length > 0 ? sameAs : undefined,
  })
  // Stops saved text from closing the <script> tag
  return json.replace(/</g, '\\u003c')
}
