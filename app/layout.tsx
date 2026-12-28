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
import { unstable_rethrow } from 'next/navigation'
import { GlobalConfigProvider, type TenantConfig } from '@/context/GlobalConfigContext'
import { getPublicConfig, siteUrl } from '@/lib/tenantConfig'
import { brandAttributes, safeCss } from '@/lib/branding'
import { AppLoadingGate }        from '@/components/AppLoadingGate'

const inter = Inter({ subsets: ['latin'] })

/** Read straight from the database. Fetching our own URL fails on protected deployments, which left
 *  search engines with placeholder text instead of what was saved in Settings. */
async function fetchInstituteConfig() {
  try {
    return await getPublicConfig() as unknown as TenantConfig
  } catch (err) {
    unstable_rethrow(err) // Next.js uses errors to mark a page as dynamic; those must pass through
    console.error('[layout] settings unavailable:', err)
    return null
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const cfg = await fetchInstituteConfig()

  const siteName    = cfg?.name            || 'Institute Portal'
  const title       = cfg?.seo_title       || siteName
  const description = cfg?.seo_description || (cfg?.tagline || 'Student management and learning portal.')
  const ogImage     = cfg?.og_image_url    || undefined
  const faviconUrl  = cfg?.favicon_url     || undefined

  return {
    metadataBase: new URL(await siteUrl()),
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
  const lang = cfg?.language || 'en'

  return (
    <html lang={lang} data-scroll-behavior="smooth" suppressHydrationWarning {...brandAttributes(cfg)}>
      <body className={inter.className}>
        <style id="tenant-custom-css" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: safeCss(cfg?.custom_css) }} />
        {/* L-5: noscript fallback — required for basic accessibility compliance */}
        <noscript>
          <div style={{ padding: '2rem', textAlign: 'center', fontFamily: 'sans-serif' }}>
            This application requires JavaScript to be enabled.
          </div>
        </noscript>
        <GlobalConfigProvider initialConfig={cfg}>
          <AppLoadingGate>{children}</AppLoadingGate>
        </GlobalConfigProvider>
      </body>
    </html>
  )
}
