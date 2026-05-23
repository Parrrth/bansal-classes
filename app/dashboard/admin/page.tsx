// app/dashboard/admin/page.tsx
// Server component — exports metadata and re-exports the client component.
// 'use client' CANNOT coexist with `export const metadata` in the same file.
//
// ⚠️  DO NOT DELETE _page.tsx — this file re-exports it.
//     Both files are required for this route to work correctly.
//     See: https://nextjs.org/docs/app/api-reference/functions/generate-metadata
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Dashboard',
  robots: { index: false, follow: false },
}

export { default } from './_page'
