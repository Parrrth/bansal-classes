// app/maintenance/page.tsx
// Full-screen maintenance page — shown to students when maintenance_mode = true.
// Admin layout redirects back if admin tries to access this.
'use client'

import { useEffect, useState } from 'react'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

export default function MaintenancePage() {
  const { config, loading } = useGlobalConfig()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  // If maintenance is off, redirect to home
  useEffect(() => {
    if (!loading && config && !config.maintenance_mode) {
      window.location.href = '/'
    }
  }, [loading, config])

  const name    = config?.name    ?? 'Institute'
  const logoUrl = config?.logo_url ?? null
  const color   = config?.primary_color ?? '#01696f'
  const message = config?.maintenance_message
    || 'We are performing scheduled maintenance and will be back shortly. Thank you for your patience.'

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center bg-gray-50 px-4"
      style={{ opacity: mounted ? 1 : 0, transition: 'opacity 0.4s ease' }}
    >
      {/* Card */}
      <div className="w-full max-w-md bg-white rounded-2xl border border-gray-200 shadow-lg overflow-hidden">
        {/* Coloured top stripe */}
        <div className="h-2 w-full" style={{ background: color }} />

        <div className="px-8 py-10 text-center">
          {/* Logo or initial */}
          {logoUrl ? (
            <img src={logoUrl} alt={name} className="h-14 w-auto object-contain mx-auto mb-5" />
          ) : (
            <div
              className="h-14 w-14 rounded-xl flex items-center justify-center text-white text-xl font-bold mx-auto mb-5"
              style={{ background: color }}
            >
              {name.charAt(0)}
            </div>
          )}

          {/* Wrench icon */}
          <div className="text-5xl mb-4">🔧</div>

          <h1 className="text-xl font-bold text-gray-900 mb-2">Under Maintenance</h1>
          <p className="text-sm text-gray-500 leading-relaxed max-w-xs mx-auto">{message}</p>

          <div className="mt-8 pt-6 border-t border-gray-100">
            <p className="text-xs text-gray-400">{name}</p>
          </div>
        </div>
      </div>

      <p className="mt-6 text-xs text-gray-400">
        Are you an admin?{' '}
        <a href="/login" className="underline hover:text-gray-600 transition">
          Sign in here
        </a>
      </p>
    </div>
  )
}
