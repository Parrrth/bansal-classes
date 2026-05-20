'use client'
// app/dashboard/student/_page.tsx
// Original student dashboard content — moved here so page.tsx can be a
// server component that exports metadata (M-1) while this file stays 'use client'.

import { useStudent } from '@/context/StudentContext'
import { useGlobalConfig } from '@/context/GlobalConfigContext'
import Link from 'next/link'

export default function StudentDashboardHome() {
  const student = useStudent()
  const { config, featureFlags } = useGlobalConfig()
  const accent = config?.secondary_color ?? '#059669'

  if (!student) {
    return (
      <div className="flex items-center justify-center h-48 text-gray-400 text-sm">
        Loading…
      </div>
    )
  }

  const cards = [
    featureFlags.attendance    && { href: '/dashboard/student/attendance',    emoji: '📅', label: 'Attendance' },
    featureFlags.exams         && { href: '/dashboard/student/exams',          emoji: '📝', label: 'Exam Results' },
    featureFlags.fees          && { href: '/dashboard/student/fees',           emoji: '💳', label: 'Fee Status' },
    featureFlags.timetable     && { href: '/dashboard/student/timetable',      emoji: '🕒', label: 'Timetable' },
    featureFlags.resources     && { href: '/dashboard/student/resources',      emoji: '📚', label: 'Resources' },
    featureFlags.announcements && { href: '/dashboard/student/announcements',  emoji: '📣', label: 'Announcements' },
  ].filter(Boolean) as { href: string; emoji: string; label: string }[]

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Welcome banner */}
      <div
        className="rounded-2xl px-6 py-5 text-white"
        style={{ background: accent }}
      >
        <p className="text-sm opacity-80">Welcome back,</p>
        <h1 className="text-2xl font-bold mt-0.5">{student.name}</h1>
        {student.batch_name && (
          <p className="text-sm opacity-80 mt-1">{student.batch_name}</p>
        )}
      </div>

      {/* Feature cards */}
      {cards.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {cards.map(card => (
            <Link
              key={card.href}
              href={card.href}
              className="flex flex-col items-center justify-center gap-2 py-6 bg-white border border-gray-200
                rounded-2xl hover:shadow-md hover:border-gray-300 transition text-center group"
            >
              <span className="text-3xl group-hover:scale-110 transition-transform">{card.emoji}</span>
              <span className="text-sm font-medium text-gray-700">{card.label}</span>
            </Link>
          ))}
        </div>
      )}

      {/* Quick info */}
      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-100">
          <h2 className="text-sm font-semibold text-gray-700">Your Details</h2>
        </div>
        <dl className="divide-y divide-gray-50">
          {[
            { label: 'Roll Number', value: student.roll_number },
            { label: 'Batch',       value: student.batch_name ?? '—' },
            { label: 'Email',       value: student.email ?? '—' },
            { label: 'Phone',       value: student.phone ?? '—' },
          ].map(row => (
            <div key={row.label} className="flex items-center justify-between px-5 py-3">
              <dt className="text-xs text-gray-500">{row.label}</dt>
              <dd className="text-sm font-medium text-gray-900">{row.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  )
}
