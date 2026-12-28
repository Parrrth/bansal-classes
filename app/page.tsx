// app/page.tsx
// Server wrapper for the landing page: adds what search engines need, then renders it.
import type { Metadata } from 'next'
import { unstable_rethrow } from 'next/navigation'
import { organizationJsonLd } from '@/lib/structuredData'
import LandingPage from './_landing'

// Set per page, not in the layout, or every page would name the home page as its main address.
export const metadata: Metadata = { alternates: { canonical: '/' } }

export default async function HomePage() {
  const jsonLd = await organizationJsonLd().catch(err => {
    unstable_rethrow(err)
    console.error('[home] structured data unavailable:', err)
    return null
  })
  return (
    <>
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />}
      <LandingPage />
    </>
  )
}
