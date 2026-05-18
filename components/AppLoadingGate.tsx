'use client'
// components/AppLoadingGate.tsx
// Gates protected routes behind the GlobalConfigProvider loading state.
// Public paths are never blocked — they render immediately.
//
// White-label notes:
//  - No hardcoded institute name or domain.
//  - Spinner colour is driven by the CSS variable --primary which is set
//    dynamically by GlobalConfigContext.applyBranding() as soon as config loads.
//  - The "Loading…" fallback title replaces whatever the browser tab currently
//    shows (which may be a raw Vercel deployment URL) without baking any
//    specific domain name into the source.

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

// Routes that should NEVER be blocked by the loading gate
const PUBLIC_PATHS = ['/', '/login', '/login/student', '/reset-password']

function isPublicPath(pathname: string) {
  if (PUBLIC_PATHS.includes(pathname)) return true
  if (pathname.startsWith('/auth/'))       return true
  if (pathname.startsWith('/portal'))      return true   // portal handles its own loading
  if (pathname.startsWith('/maintenance')) return true
  return false
}

export function AppLoadingGate({ children }: { children: React.ReactNode }) {
  const { config, loading } = useGlobalConfig()
  const pathname = usePathname()

  // Update tab title as soon as config arrives (client-side navigation)
  useEffect(() => {
    const name = config?.name
    if (name) document.title = name
  }, [config?.name])

  // While config is still loading, replace any raw deployment-URL title
  // (e.g. "abc123.vercel.app") with a neutral "Loading…" placeholder.
  // We detect deployment-URL titles by checking for common Vercel/Netlify
  // hostname patterns rather than hardcoding a specific domain.
  useEffect(() => {
    const current = document.title
    const isRawHostname =
      !current ||
      current.endsWith('.vercel.app') ||
      current.endsWith('.netlify.app') ||
      current === window.location.hostname
    if (isRawHostname) {
      document.title = 'Loading\u2026'
    }
  }, [])

  // Never block public pages — they handle their own state
  if (isPublicPath(pathname)) return <>{children}</>

  // Only block dashboard/protected routes while config is loading
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="flex flex-col items-center gap-4">
          {/*
            Spinner colour uses the --primary CSS variable injected by
            applyBranding() in GlobalConfigContext.  Tailwind JIT can't
            resolve dynamic CSS vars in arbitrary value syntax, so we use
            an inline style for the border-top colour.
          */}
          <div
            className="h-10 w-10 rounded-full border-4 border-gray-200 animate-spin"
            style={{ borderTopColor: 'var(--primary, #01696f)' }}
          />
          <p className="text-sm text-gray-400 font-medium">Loading\u2026</p>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
