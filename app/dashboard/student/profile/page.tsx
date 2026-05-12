'use client'

import { useEffect, useState } from 'react'
import { useStudent } from '@/context/StudentContext'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

type SaveState = 'idle' | 'saving' | 'saved' | 'error'

export default function StudentProfilePage() {
  const student = useStudent()
  const { config } = useGlobalConfig()
  const secondaryColor = config?.secondary_color ?? '#059669'

  const [phone, setPhone] = useState('')
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [saveMsg, setSaveMsg] = useState('')

  useEffect(() => {
    if (student) setPhone(student.phone ?? '')
  }, [student])

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setSaveState('saving')
    try {
      const res = await fetch('/api/student/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      })
      if (!res.ok) throw new Error(await res.text())
      setSaveState('saved')
      setSaveMsg('Profile updated successfully!')
    } catch {
      setSaveState('error')
      setSaveMsg('Could not save. Please try again.')
    } finally {
      setTimeout(() => setSaveState('idle'), 3000)
    }
  }

  const initials = student?.name
    ? student.name.split(' ').map((w: string) => w[0]).slice(0, 2).join('').toUpperCase()
    : '?'

  if (!student) {
    return (
      <div className="space-y-4 animate-pulse max-w-xl mx-auto">
        <div className="h-32 bg-gray-200 rounded-2xl" />
        <div className="h-64 bg-gray-200 rounded-xl" />
      </div>
    )
  }

  const statusColor = student.account_status === 'ACTIVE'
    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
    : 'bg-red-50 text-red-700 border-red-200'

  return (
    <div className="max-w-xl mx-auto space-y-5">

      {/* Avatar card */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6 flex items-center gap-5">
        <div
          className="w-20 h-20 rounded-full flex items-center justify-center text-white text-2xl font-bold flex-shrink-0 overflow-hidden shadow"
          style={{ background: secondaryColor }}
        >
          {student.profile_image_url
            ? <img src={student.profile_image_url} className="w-20 h-20 object-cover" alt="" />
            : initials
          }
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold text-gray-900 truncate">{student.name}</h1>
          <div className="flex items-center gap-2 mt-1.5 flex-wrap">
            {student.student_code && (
              <span className="text-xs font-semibold bg-gray-100 text-gray-700 px-2.5 py-1 rounded-full">
                ID: {student.student_code}
              </span>
            )}
            <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${statusColor}`}>
              {student.account_status}
            </span>
          </div>
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            {student.batch_name && (
              <span className="text-xs text-gray-500">📚 {student.batch_name}</span>
            )}
            {student.class_level && (
              <span className="text-xs text-gray-500">
                Class {student.class_level}{student.stream ? ` · ${student.stream}` : ''}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Academic info */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-gray-100">
          <h2 className="text-sm font-semibold text-gray-900">Academic Details</h2>
        </div>
        <div className="divide-y divide-gray-50">
          {[
            { label: 'Student ID', value: student.student_code ?? '—' },
            { label: 'Batch',      value: student.batch_name ?? '—' },
            { label: 'Class',      value: student.class_level ? `Class ${student.class_level}` : '—' },
            { label: 'Stream',     value: student.stream ?? '—' },
            { label: 'Admission Date', value: student.admission_date
                ? new Date(student.admission_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
                : '—' },
          ].map(row => (
            <div key={row.label} className="flex items-center justify-between px-5 py-3">
              <span className="text-xs text-gray-500">{row.label}</span>
              <span className="text-sm font-medium text-gray-800">{row.value}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Editable contact info */}
      <form onSubmit={handleSave} className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-gray-100">
          <h2 className="text-sm font-semibold text-gray-900">Contact Information</h2>
        </div>
        <div className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Email (read-only)</label>
            <input
              type="text"
              value={student.email ?? '—'}
              disabled
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm text-gray-500 bg-gray-50 cursor-not-allowed"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Phone Number</label>
            <input
              type="tel"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              placeholder="Enter your phone number"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none transition"
              onFocus={e => (e.target.style.boxShadow = `0 0 0 2px ${secondaryColor}40`)}
              onBlur={e => (e.target.style.boxShadow = '')}
            />
          </div>

          {saveMsg && (
            <div className={`text-xs px-3 py-2 rounded-lg ${
              saveState === 'saved' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-red-50 text-red-700 border border-red-200'
            }`}>
              {saveMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={saveState === 'saving'}
            className="w-full py-2.5 rounded-lg text-white text-sm font-semibold transition disabled:opacity-60"
            style={{ background: secondaryColor }}
          >
            {saveState === 'saving' ? 'Saving…' : saveState === 'saved' ? '✅ Saved!' : 'Save Changes'}
          </button>
        </div>
      </form>

    </div>
  )
}
