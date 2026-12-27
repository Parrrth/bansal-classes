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

// Only the dashboards wait for settings. Holding back anything else would show search engines
// a loading screen instead of the page.
function isDashboard(pathname: string) {
  return /^\/(dashboard|admin)(\/|$)/.test(pathname)
}

export function AppLoadingGate({ children }: { children: React.ReactNode }) {
  const { config, loading } = useGlobalConfig()
  const pathname = usePathname()

  // Dashboards show the institute name. Public pages keep the title from Settings → SEO.
  useEffect(() => {
    const name = config?.name
    if (name && isDashboard(pathname)) document.title = name
  }, [config?.name, pathname])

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
  if (!isDashboard(pathname)) return <>{children}</>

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
          <p className="text-sm text-gray-400 font-medium">Loading…</p>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
