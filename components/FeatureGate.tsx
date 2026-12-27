'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useGlobalConfig } from '@/context/GlobalConfigContext'
import { FEATURE_LABELS, featureForPath, isFeatureOn } from '@/lib/features'

/** Replaces a page whose feature is switched off in Settings, however it was opened. */
export default function FeatureGate({ children }: { children: React.ReactNode }) {
  const { config } = useGlobalConfig()
  const pathname = usePathname()
  const feature = featureForPath(pathname)
  if (!feature || isFeatureOn(config, feature)) return <>{children}</>

  const isStudent = pathname.startsWith('/dashboard/student')
  return (
    <div className="max-w-md mx-auto mt-10 bg-white border border-gray-200 rounded-2xl px-6 py-14 text-center">
      <h1 className="text-base font-semibold text-gray-900">{FEATURE_LABELS[feature]} is turned off</h1>
      <p className="text-sm text-gray-500 mt-2">
        {isStudent
          ? 'Your institute is not using this section at the moment.'
          : 'Existing data is kept. Turn it back on in Settings → Features to use it again.'}
      </p>
      <Link href={isStudent ? '/dashboard/student' : '/dashboard/admin'}
        className="inline-block mt-5 text-sm font-medium text-blue-700 hover:underline">
        Back to dashboard
      </Link>
    </div>
  )
}
