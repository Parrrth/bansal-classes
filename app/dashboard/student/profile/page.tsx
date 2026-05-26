'use client'

import { useStudentContext } from '@/context/StudentContext'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

export default function ProfilePage() {
  const { student, loaded, error } = useStudentContext()
  const { config } = useGlobalConfig()
  const accent = config?.secondary_color ?? '#059669'

  if (!loaded) {
    return (
      <div className="flex items-center justify-center h-48">
        <div className="w-6 h-6 border-2 border-gray-300 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (error || !student) {
    return (
      <div className="flex flex-col items-center justify-center h-48 gap-2 text-center">
        <p className="text-sm font-medium text-red-600">
          {error ?? 'Profile not found.'}
        </p>
        <p className="text-xs text-gray-500">Please contact your administrator.</p>
      </div>
    )
  }

  const fields = [
    { label: 'Full Name',     value: student.name },
    { label: 'Roll Number',   value: student.roll_number },
    { label: 'Email',         value: student.email ?? '—' },
    { label: 'Phone',         value: student.phone ?? '—' },
    { label: 'Batch',         value: student.batch_name ?? '—' },
    { label: 'Date of Birth', value: student.dob
        ? new Date(student.dob).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
        : '—' },
    { label: 'Address',       value: student.address ?? '—' },
    { label: 'Guardian Name', value: student.guardian_name ?? '—' },
    { label: 'Guardian Phone',value: student.guardian_phone ?? '—' },
  ]

  return (
    <div className="max-w-xl mx-auto">
      {/* Avatar + name header */}
      <div className="flex items-center gap-4 mb-6">
        <div
          className="w-16 h-16 rounded-full flex items-center justify-center text-white text-2xl font-bold flex-shrink-0"
          style={{ background: accent }}
        >
          {(student.name ?? '?').charAt(0).toUpperCase()}
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-900">{student.name}</h1>
          <p className="text-sm text-gray-500">{student.roll_number}</p>
        </div>
      </div>

      {/* Details card */}
      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-100">
          <h2 className="text-sm font-semibold text-gray-700">Personal Details</h2>
        </div>
        <dl className="divide-y divide-gray-50">
          {fields.map(f => (
            <div key={f.label} className="flex items-baseline justify-between px-5 py-3">
              <dt className="text-xs font-medium text-gray-500 w-36 flex-shrink-0">{f.label}</dt>
              <dd className="text-sm text-gray-900 text-right">{f.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  )
}
