// app/dashboard/admin/page.tsx
// Server component — exports metadata (M-1) and re-exports the client component.
// 'use client' CANNOT coexist with export const metadata in the same file.
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Dashboard',
  robots: { index: false, follow: false },
}

export { default } from './_page'
