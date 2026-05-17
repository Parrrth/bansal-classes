// app/(public)/[slug]/not-found.tsx
// Shown when notFound() is called for an unknown or unpublished CMS slug.
// Next.js automatically renders this file for the nearest route segment.

import Link from 'next/link'

export default function CmsPageNotFound() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-white px-6 text-center">
      <div className="space-y-5 max-w-md">
        <div className="text-7xl">📄</div>
        <h1 className="text-3xl font-extrabold text-gray-900">Page not found</h1>
        <p className="text-gray-500 text-base leading-relaxed">
          The page you&apos;re looking for doesn&apos;t exist or hasn&apos;t been published yet.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
          <Link
            href="/"
            className="px-6 py-2.5 bg-gray-900 text-white text-sm font-semibold rounded-xl hover:bg-gray-700 transition"
          >
            ← Back to Home
          </Link>
          <Link
            href="/portal"
            className="px-6 py-2.5 border border-gray-200 text-gray-700 text-sm font-semibold rounded-xl hover:bg-gray-50 transition"
          >
            Go to Portal
          </Link>
        </div>
      </div>
    </main>
  )
}
