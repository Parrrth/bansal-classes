// app/(public)/[slug]/loading.tsx
// Streaming skeleton shown while a CMS public page is being fetched.
// Displayed by Next.js automatically during the ISR/SSR data fetch.

export default function CmsPageLoading() {
  return (
    <main className="min-h-screen bg-white animate-pulse">
      {/* Hero skeleton */}
      <div className="h-72 sm:h-96 bg-gray-200 rounded-none" />

      {/* Content block skeletons */}
      <div className="max-w-5xl mx-auto px-6 py-16 space-y-10">
        {/* Heading */}
        <div className="space-y-3 text-center">
          <div className="h-8 bg-gray-200 rounded-lg w-1/2 mx-auto" />
          <div className="h-4 bg-gray-100 rounded w-1/3 mx-auto" />
        </div>

        {/* 3-column grid */}
        <div className="grid sm:grid-cols-3 gap-5">
          {[0, 1, 2].map(i => (
            <div key={i} className="h-40 bg-gray-100 rounded-2xl" />
          ))}
        </div>

        {/* Text block */}
        <div className="space-y-2 max-w-2xl mx-auto">
          <div className="h-4 bg-gray-100 rounded w-full" />
          <div className="h-4 bg-gray-100 rounded w-5/6" />
          <div className="h-4 bg-gray-100 rounded w-4/6" />
        </div>
      </div>
    </main>
  )
}
