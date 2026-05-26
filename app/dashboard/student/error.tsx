'use client'
// app/dashboard/student/error.tsx
// Next.js error boundary for the student portal subtree.
// Shown inside the existing student shell — sidebar and bottom nav remain visible.
import { useEffect } from 'react'
import { AlertTriangle, RefreshCw, Home } from 'lucide-react'
import Link from 'next/link'

export default function StudentDashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('[StudentDashboardError]', error.message, error.digest)
  }, [error])

  return (
    <div className="flex flex-col items-center justify-center min-h-[50vh] p-8 text-center">
      <div className="w-16 h-16 rounded-full bg-amber-50 flex items-center justify-center mb-5">
        <AlertTriangle size={30} className="text-amber-500" strokeWidth={1.5} />
      </div>

      <h2 className="text-xl font-bold text-gray-900 mb-2">Couldn&apos;t load this page</h2>
      <p className="text-gray-500 text-sm max-w-xs mb-2">
        There was a problem loading your data. Please try again.
      </p>
      <p className="text-gray-400 text-xs max-w-xs mb-6">
        If it keeps happening, contact your institute with the error ID below.
      </p>

      {error?.digest && (
        <p className="text-[11px] text-gray-300 font-mono bg-gray-50 px-3 py-1.5 rounded-lg mb-6 select-all">
          Error ID: {error.digest}
        </p>
      )}

      <div className="flex flex-wrap gap-3 justify-center">
        <button
          onClick={reset}
          className="flex items-center gap-2 px-5 py-2.5 bg-gray-900 text-white text-sm font-semibold rounded-xl hover:bg-gray-700 transition"
        >
          <RefreshCw size={14} strokeWidth={2} />
          Try again
        </button>
        <Link
          href="/dashboard/student"
          className="flex items-center gap-2 px-5 py-2.5 border border-gray-200 text-gray-700 text-sm font-semibold rounded-xl hover:bg-gray-50 transition"
        >
          <Home size={14} strokeWidth={2} />
          My Dashboard
        </Link>
      </div>
    </div>
  )
}
