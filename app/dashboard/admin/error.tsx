'use client'
// app/dashboard/admin/error.tsx
// Error boundary for the admin dashboard subtree.
// Catches errors in any admin page without crashing the whole app.
// Shows a recovery UI inside the existing admin layout.
import { useEffect } from 'react'
import { AlertTriangle, RefreshCw, ArrowLeft } from 'lucide-react'
import Link from 'next/link'

export default function AdminDashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('[AdminDashboardError]', error)
  }, [error])

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] p-8 text-center">
      <div className="w-14 h-14 rounded-full bg-red-50 flex items-center justify-center mb-5">
        <AlertTriangle size={28} className="text-red-500" strokeWidth={1.75} />
      </div>
      <h2 className="text-xl font-bold text-gray-900 mb-2">Page failed to load</h2>
      <p className="text-gray-500 text-sm max-w-sm mb-6">
        Something went wrong loading this page. Your data is safe — this is a display error.
      </p>
      {error?.digest && (
        <p className="text-xs text-gray-400 font-mono mb-5">Error ID: {error.digest}</p>
      )}
      <div className="flex gap-3">
        <button
          onClick={reset}
          className="flex items-center gap-2 px-4 py-2 bg-gray-900 text-white text-sm font-semibold rounded-lg hover:bg-gray-700 transition"
        >
          <RefreshCw size={14} strokeWidth={2} />
          Try again
        </button>
        <Link
          href="/dashboard/admin"
          className="flex items-center gap-2 px-4 py-2 border border-gray-200 text-gray-700 text-sm font-semibold rounded-lg hover:bg-gray-50 transition"
        >
          <ArrowLeft size={14} strokeWidth={2} />
          Back to dashboard
        </Link>
      </div>
    </div>
  )
}
