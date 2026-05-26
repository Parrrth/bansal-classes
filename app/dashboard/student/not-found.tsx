// app/dashboard/student/not-found.tsx
// Shown when a student navigates to a portal sub-route that doesn't exist.
import Link from 'next/link'
import { SearchX, ArrowLeft } from 'lucide-react'

export default function StudentNotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[50vh] p-8 text-center">
      <div className="w-16 h-16 rounded-full bg-amber-50 flex items-center justify-center mb-5">
        <SearchX size={30} className="text-amber-400" strokeWidth={1.5} />
      </div>
      <h2 className="text-xl font-bold text-gray-900 mb-2">Page not found</h2>
      <p className="text-gray-500 text-sm max-w-xs mb-8">
        This section of your portal doesn&apos;t exist or may have been disabled by your institute.
      </p>
      <Link
        href="/dashboard/student"
        className="flex items-center gap-2 px-5 py-2.5 bg-gray-900 text-white text-sm font-semibold rounded-xl hover:bg-gray-700 transition"
      >
        <ArrowLeft size={14} strokeWidth={2} />
        Back to My Dashboard
      </Link>
    </div>
  )
}
