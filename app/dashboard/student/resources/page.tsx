// Feature guard wrapper for Resources
'use client'
import { useGlobalConfig } from '@/context/GlobalConfigContext'
import ResourcesContent from './ResourcesContent'

export default function ResourcesPage() {
  const { config } = useGlobalConfig()
  if (config && config.feature_resources === false) {
    return (
      <div className="max-w-3xl mx-auto">
        <div className="bg-white border border-gray-200 rounded-2xl py-20 flex flex-col items-center text-center px-6">
          <span className="text-5xl mb-4">📚</span>
          <h2 className="text-base font-semibold text-gray-800">Resources Not Enabled</h2>
          <p className="text-sm text-gray-500 mt-1 max-w-xs">This feature hasn't been enabled for your institute yet.</p>
        </div>
      </div>
    )
  }
  return <ResourcesContent />
}
