import './globals.css'
import { Inter } from 'next/font/google'
import type { Metadata } from 'next'
import { GlobalConfigProvider } from '@/context/GlobalConfigContext'
import { AppLoadingGate } from '@/components/AppLoadingGate'
import { createServiceClient } from '@/lib/supabase/server'

const inter = Inter({ subsets: ['latin'] })

/** Fetches tenant settings server-side so Next.js can set <title>, og:image, etc. */
async function getTenantMeta() {
  try {
    const supabase = createServiceClient()
    const { data } = await supabase
      .from('tenant_settings')
      .select('name, tagline, seo_title, seo_description, og_image_url, favicon_url')
      .maybeSingle()
    return data
  } catch {
    return null
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const meta = await getTenantMeta()
  const siteName = meta?.name ?? 'Institute'
  const title    = meta?.seo_title ?? siteName
  const desc     = meta?.seo_description ?? meta?.tagline ?? `Welcome to ${siteName}`
  const ogImage  = meta?.og_image_url ?? meta?.favicon_url ?? undefined

  return {
    title: {
      default: title,
      template: `%s | ${siteName}`,
    },
    description: desc,
    openGraph: {
      title,
      description: desc,
      siteName,
      ...(ogImage ? { images: [{ url: ogImage }] } : {}),
    },
    ...(meta?.favicon_url
      ? { icons: { icon: meta.favicon_url, shortcut: meta.favicon_url } }
      : {}),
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
