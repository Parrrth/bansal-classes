'use client'

import { useGlobalConfig } from '@/context/GlobalConfigContext'

export function AppLoadingGate({ children }: { children: React.ReactNode }) {
  const { loading } = useGlobalConfig()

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
