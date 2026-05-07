'use client'

import { useEffect } from 'react'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

export function AppLoadingGate({ children }: { children: React.ReactNode }) {
  const { config, loading } = useGlobalConfig()

  // Set tab title as soon as config is available (covers hard refresh + navigation)
  useEffect(() => {
    const name = config?.name
    if (name) {
      document.title = name
    }
  }, [config?.name])

  // Also set a sensible default immediately on mount (before config loads)
  useEffect(() => {
    if (!document.title || document.title === 'bansal-classes-beta.vercel.app') {
      document.title = 'Loading…'
    }
  }, [])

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
