import './globals.css'
import { Inter } from 'next/font/google'
import { GlobalConfigProvider } from '@/context/GlobalConfigContext'
import { AppLoadingGate } from '@/components/AppLoadingGate'
import type { Metadata } from 'next'
import { createServiceClient } from '@/lib/supabase/server'

const inter = Inter({ subsets: ['latin'] })

// Fetches branding at request time (server-side) for accurate SEO on first load.
// Falls back gracefully if the DB row doesn't exist yet.
export async function generateMetadata(): Promise<Metadata> {
  try {
    const service = createServiceClient()
    const { data } = await service
      .from('tenant_settings')
      .select('name, tagline, seo_title, seo_description, og_image_url, favicon_url')
      .maybeSingle()

    const name        = data?.name          ?? 'Institute'
    const tagline     = data?.tagline       ?? null
    const seoTitle    = data?.seo_title     ?? (tagline ? `${name} — ${tagline}` : name)
    const seoDesc     = data?.seo_description ?? tagline ?? `${name} — Student & Admin Portal`
    const ogImage     = data?.og_image_url  ?? null
    const faviconUrl  = data?.favicon_url   ?? null

    return {
      title: {
        default:  seoTitle,
        template: `%s | ${name}`,
      },
      description: seoDesc,
      openGraph: {
        title:       seoTitle,
        description: seoDesc,
        ...(ogImage ? { images: [{ url: ogImage }] } : {}),
      },
      ...(faviconUrl
        ? { icons: { icon: faviconUrl, shortcut: faviconUrl } }
        : {}),
    }
  } catch {
    // Never break the app if DB is unreachable during metadata generation
    return {
      title: {
        default:  'Institute Portal',
        template: '%s | Institute',
      },
      description: 'Student & Admin Portal',
    }
  }
}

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
