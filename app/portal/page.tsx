// app/portal/page.tsx
// M-6: Portal login should never be indexed by search engines.
import type { Metadata } from 'next'
import PortalPageClient from './_client'

export const metadata: Metadata = {
  title: 'Login',
  robots: { index: false, follow: false },
}

export default function PortalPage() {
  return <PortalPageClient />
}
