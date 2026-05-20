// app/dashboard/student/page.tsx
// M-1: Added page-level metadata — tab title becomes "Dashboard | <InstituteName>"
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Dashboard',
  robots: { index: false, follow: false },
}

export { default } from './_page'
