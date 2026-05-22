// components/PublicNav.tsx
// Shared public navigation bar rendered on the landing page.
// Fetches published CMS page slugs at request time and shows nav links
// for known pages (About, FAQ, Contact) if they exist in the DB.
//
// This is a Server Component — runs on the server, zero client JS overhead.

import Link from 'next/link'
import { createClient } from '@supabase/supabase-js'

const KNOWN_NAV_PAGES: { slug: string; label: string }[] = [
  { slug: '/about',   label: 'About'   },
  { slug: '/faq',     label: 'FAQ'     },
  { slug: '/contact', label: 'Contact' },
]

async function getPublishedSlugs(): Promise<Set<string>> {
  try {
    const sb = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )
    // Resolve tenant
    const { data: tenant } = await sb
      .from('tenant_settings')
      .select('id')
      .order('created_at', { ascending: true })
      .limit(1)
      .single()
    if (!tenant) return new Set()

    const { data: pages } = await sb
      .from('cms_pages')
      .select('slug')
      .eq('tenant_id', tenant.id)
      .eq('status', 'published')

    return new Set((pages ?? []).map((p: { slug: string }) => p.slug))
  } catch {
    return new Set()
  }
}

export default async function PublicNav({
  color,
}: {
  color: string
}) {
  const publishedSlugs = await getPublishedSlugs()

  const navLinks = KNOWN_NAV_PAGES.filter(p => publishedSlugs.has(p.slug))

  if (navLinks.length === 0) return null

  return (
    <nav className="hidden md:flex items-center gap-1">
      {navLinks.map(({ slug, label }) => (
        <Link
          key={slug}
          // Strip leading '/' so href is '/about' (correct absolute path)
          href={slug}
          className="px-3 py-1.5 text-sm font-medium text-gray-600 rounded-lg hover:bg-gray-100 hover:text-gray-900 transition"
        >
          {label}
        </Link>
      ))}
    </nav>
  )
}
