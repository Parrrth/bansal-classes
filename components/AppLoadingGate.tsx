'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

// Routes that should NEVER be blocked by the loading gate
const PUBLIC_PATHS = ['/', '/login', '/login/student', '/reset-password']

function isPublicPath(pathname: string) {
  if (PUBLIC_PATHS.includes(pathname)) return true
  if (pathname.startsWith('/auth/')) return true
  return false
}

export function AppLoadingGate({ children }: { children: React.ReactNode }) {
  const { config, loading } = useGlobalConfig()
  const pathname = usePathname()

  // Set tab title as soon as config is available
  useEffect(() => {
    const name = config?.name
    if (name) document.title = name
  }, [config?.name])

  // Sensible default immediately on mount
  useEffect(() => {
    if (!document.title || document.title === 'bansal-classes-beta.vercel.app') {
      document.title = 'Loading…'
    }
  }, [])

  // Never block public pages — they handle their own state
  if (isPublicPath(pathname)) return <>{children}</>

  // Only block dashboard/protected routes while loading
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="flex flex-col items-center gap-4">
          <div className="h-10 w-10 rounded-full border-4 border-gray-200 border-t-[#01696f] animate-spin" />
          <p className="text-sm text-gray-400 font-medium">Loading…</p>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
