// Feature guard wrapper — if feature_attendance is disabled, show a friendly message
'use client'

import { useGlobalConfig } from '@/context/GlobalConfigContext'
import AttendanceContent from './AttendanceContent'

export default function AttendancePage() {
  const { config } = useGlobalConfig()

  // P4-006 FIX: config is null while loading — don't flash AttendanceContent before guard runs
  if (!config) {
    return (
      <div className="space-y-4 max-w-3xl mx-auto">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="h-24 bg-gray-200 rounded-xl animate-pulse" />
        ))}
      </div>
    )
  }

  if (config.feature_attendance === false) {
    return (
      <div className="max-w-3xl mx-auto">
        <div className="bg-white border border-gray-200 rounded-2xl py-20 flex flex-col items-center text-center px-6">
          <span className="text-5xl mb-4">📅</span>
          <h2 className="text-base font-semibold text-gray-800">Attendance Not Enabled</h2>
          <p className="text-sm text-gray-500 mt-1 max-w-xs">This feature hasn't been enabled for your institute yet. Please contact your admin.</p>
        </div>
      </div>
    )
  }

  return <AttendanceContent />
}
