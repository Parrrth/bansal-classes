'use client'
// app/dashboard/admin/error.tsx
// Next.js error boundary for the entire admin dashboard subtree.
// Rendered instead of crashing the whole shell when any admin page throws.
import { useEffect } from 'react'
import { AlertTriangle, RefreshCw, Home } from 'lucide-react'
import Link from 'next/link'

export default function AdminDashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    // Log to Vercel / Sentry / console — digest is the server-side error ID
    console.error('[AdminDashboardError]', error.message, error.digest)
  }, [error])

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] p-8 text-center">
      <div className="w-16 h-16 rounded-full bg-red-50 flex items-center justify-center mb-5">
        <AlertTriangle size={30} className="text-red-500" strokeWidth={1.5} />
      </div>

      <h2 className="text-xl font-bold text-gray-900 mb-2">This page failed to load</h2>
      <p className="text-gray-500 text-sm max-w-xs mb-2">
        Something went wrong displaying this admin page. Your data is safe — this is a display error only.
      </p>
      <p className="text-gray-400 text-xs max-w-xs mb-6">
        If the problem persists, try refreshing the whole page or contact your system administrator.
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
          href="/dashboard/admin"
          className="flex items-center gap-2 px-5 py-2.5 border border-gray-200 text-gray-700 text-sm font-semibold rounded-xl hover:bg-gray-50 transition"
        >
          <Home size={14} strokeWidth={2} />
          Admin home
        </Link>
      </div>
    </div>
  )
}
