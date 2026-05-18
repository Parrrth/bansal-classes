// app/layout.tsx
// Root layout — provides GlobalConfigProvider + AppLoadingGate for all routes.
// generateMetadata() runs server-side at request time so that crawlers,
// social-preview scrapers, and browser tabs all receive the correct institute
// name, description, og:image, and favicon without waiting for JS to hydrate.

import './globals.css'
import { Inter } from 'next/font/google'
import type { Metadata } from 'next'
import { GlobalConfigProvider } from '@/context/GlobalConfigContext'
import { AppLoadingGate } from '@/components/AppLoadingGate'

const inter = Inter({ subsets: ['latin'] })

// ── Server-side metadata (runs per-request, not cached) ───────────────────────
// We fetch the public /api/config endpoint.  The same data is also fetched
// client-side by GlobalConfigProvider, so there is no double DB round-trip on
// the server — Next.js deduplicates fetch() calls with the same URL within
// a single render pass.
async function fetchInstituteConfig() {
  try {
    // During SSR the base URL must be absolute.
    const baseUrl =
      process.env.NEXT_PUBLIC_SITE_URL ??
      (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000')

    const res = await fetch(`${baseUrl}/api/config`, {
      // Revalidate every 60 s so a branding change propagates quickly
      // without hammering the DB on every page request.
      next: { revalidate: 60 },
    })
    if (!res.ok) return null
    return await res.json() as {
      name: string
      tagline: string | null
      seo_title: string | null
      seo_description: string | null
      og_image_url: string | null
      favicon_url: string | null
      primary_color: string | null
    }
  } catch {
    return null
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const cfg = await fetchInstituteConfig()

  const siteName  = cfg?.name          ?? 'Institute Portal'
  const title     = cfg?.seo_title     ?? siteName
  const description = cfg?.seo_description ?? (cfg?.tagline ?? 'Student management and learning portal.')
  const ogImage   = cfg?.og_image_url  ?? undefined
  const faviconUrl = cfg?.favicon_url  ?? undefined

  return {
    title: {
      default: title,
      // Sub-pages render as "Page name | Institute name"
      template: `%s | ${siteName}`,
    },
    description,
    openGraph: {
      siteName,
      title,
      description,
      ...(ogImage ? { images: [{ url: ogImage }] } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      ...(ogImage ? { images: [ogImage] } : {}),
    },
    // Dynamic favicon — if the institute has set one in settings, use it;
    // otherwise fall back to the static app/favicon.ico already in the repo.
    ...(faviconUrl
      ? {
          icons: {
            icon: faviconUrl,
            shortcut: faviconUrl,
            apple: faviconUrl,
          },
        }
      : {}),
  }
}

// ── Root layout component ─────────────────────────────────────────────────────
export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <GlobalConfigProvider>
          <AppLoadingGate>{children}</AppLoadingGate>
        </GlobalConfigProvider>
      </body>
    </html>
  )
}
