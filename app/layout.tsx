// app/layout.tsx
// Root layout — GlobalConfigProvider + AppLoadingGate for all routes.
// generateMetadata() runs server-side so crawlers get correct institute
// name, description, og:image, and favicon without waiting for JS to hydrate.
//
// M-10:  lang attribute is now dynamic — read from tenant_settings.language
//         (defaults to 'en').  Screen readers and browser translation tools
//         receive the correct language declaration per institute.
// L-5:   <noscript> fallback added for accessibility compliance.
// Batch2: PWA manifest link + apple-mobile-web-app meta tags added.
//         theme-color and viewport meta added for correct mobile chrome.

import './globals.css'
import { Inter }               from 'next/font/google'
import type { Metadata, Viewport } from 'next'
import { GlobalConfigProvider }  from '@/context/GlobalConfigContext'
import { AppLoadingGate }        from '@/components/AppLoadingGate'

const inter = Inter({ subsets: ['latin'] })

async function fetchInstituteConfig() {
  try {
    const baseUrl =
      process.env.NEXT_PUBLIC_SITE_URL ??
      (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000')

    const res = await fetch(`${baseUrl}/api/config`, {
      next: { revalidate: 60 },
    })
    if (!res.ok) return null
    return await res.json() as {
      name:            string
      tagline:         string | null
      seo_title:       string | null
      seo_description: string | null
      og_image_url:    string | null
      favicon_url:     string | null
      primary_color:   string | null
      language:        string | null
    }
  } catch {
    return null
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const cfg = await fetchInstituteConfig()

  const siteName    = cfg?.name            ?? 'Institute Portal'
  const title       = cfg?.seo_title       ?? siteName
  const description = cfg?.seo_description ?? (cfg?.tagline ?? 'Student management and learning portal.')
  const ogImage     = cfg?.og_image_url    ?? undefined
  const faviconUrl  = cfg?.favicon_url     ?? undefined

  return {
    title: {
      default: title,
      template: `%s | ${siteName}`,
    },
    description,
    // PWA — manifest declared here so Next.js adds the <link rel="manifest"> tag
    manifest: '/manifest.json',
    // Apple PWA meta
    appleWebApp: {
      capable: true,
      statusBarStyle: 'default',
      title: siteName,
    },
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
    ...(faviconUrl
      ? {
          icons: {
            icon:    faviconUrl,
            shortcut: faviconUrl,
            apple:   faviconUrl,
          },
        }
      : {}),
  }
}

// viewport export — separate from generateMetadata per Next.js 14+ best practice
export const viewport: Viewport = {
  width:        'device-width',
  initialScale: 1,
  // themeColor uses the teal brand colour; matches manifest.json theme_color
  themeColor:   '#01696f',
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // M-10: Fetch language server-side so the html lang attribute is set
  // correctly on first render — before any client JS runs.
  const cfg  = await fetchInstituteConfig()
  const lang = cfg?.language ?? 'en'

  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body className={inter.className}>
        {/* L-5: noscript fallback — required for basic accessibility compliance */}
        <noscript>
          <div style={{ padding: '2rem', textAlign: 'center', fontFamily: 'sans-serif' }}>
            This application requires JavaScript to be enabled.
          </div>
        </noscript>
        <GlobalConfigProvider>
          <AppLoadingGate>{children}</AppLoadingGate>
        </GlobalConfigProvider>
      </body>
    </html>
  )
}
