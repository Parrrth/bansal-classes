'use client'

import { useEffect, useState } from 'react'
import { useStudent } from '@/context/StudentContext'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

function getInitials(name: string) {
  return name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
}

export default function StudentProfilePage() {
  const student = useStudent()
  const config = useGlobalConfig()
  const accent = config?.secondary_color ?? '#059669'

  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null)

  useEffect(() => {
    if (student) {
      setPhone(student.phone ?? '')
      setEmail(student.email ?? '')
    }
  }, [student])

  function showToast(msg: string, type: 'success' | 'error' = 'success') {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3500)
  }

  async function handleSave() {
    setSaving(true)
    try {
      const res = await fetch('/api/student/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, email }),
      })
      if (!res.ok) {
        const json = await res.json()
        showToast(json.error ?? 'Failed to save', 'error')
      } else {
        showToast('✅ Profile updated successfully')
      }
    } catch {
      showToast('Network error. Please try again.', 'error')
    }
    setSaving(false)
  }

  if (!student) {
    return (
      <div className="max-w-2xl mx-auto space-y-5 animate-pulse">
        <div className="h-40 bg-gray-200 rounded-2xl" />
        <div className="h-48 bg-gray-200 rounded-2xl" />
      </div>
    )
  }

  const statusColor = student.account_status === 'ACTIVE'
    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
    : 'bg-red-50 text-red-700 border-red-200'

  return (
    <div className="max-w-2xl mx-auto space-y-5">

      {/* Toast */}
      {toast && (
        <div className={`fixed top-5 right-5 z-50 px-5 py-3 rounded-xl shadow-lg text-sm font-medium ${
          toast.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'
        }`}>{toast.msg}</div>
      )}

      <div>
        <h1 className="text-xl font-bold text-gray-900">My Profile</h1>
        <p className="text-sm text-gray-500 mt-0.5">View and update your contact information</p>
      </div>

      {/* Profile Card */}
      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
        {/* Header strip */}
        <div className="h-20" style={{ background: `linear-gradient(135deg, ${accent}cc, ${accent})` }} />

        <div className="px-6 pb-6">
          {/* Avatar */}
          <div className="-mt-10 mb-4 flex items-end justify-between">
            <div
              className="w-20 h-20 rounded-2xl border-4 border-white shadow-md flex items-center justify-center text-white text-2xl font-bold"
              style={{ backgroundColor: accent }}
            >
              {student.profile_image_url
                ? <img src={student.profile_image_url} alt="" className="w-full h-full object-cover rounded-2xl" />
                : getInitials(student.name)
              }
            </div>
            <span className={`text-xs font-semibold px-3 py-1.5 rounded-full border ${statusColor}`}>
              {student.account_status}
            </span>
          </div>

          {/* Name & Badges */}
          <h2 className="text-xl font-bold text-gray-900">{student.name}</h2>
          <div className="flex flex-wrap gap-2 mt-2">
            {student.student_code && (
              <span className="text-xs font-mono bg-gray-100 text-gray-600 px-2.5 py-1 rounded-lg border border-gray-200">
                #{student.student_code}
              </span>
            )}
            {student.batch_name && (
              <span className="text-xs font-medium px-2.5 py-1 rounded-lg border text-white" style={{ backgroundColor: accent }}>
                {student.batch_name}
              </span>
            )}
            {student.class_level && (
              <span className="text-xs bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-1 rounded-lg font-medium">
                Class {student.class_level}
              </span>
            )}
            {student.stream && (
              <span className="text-xs bg-purple-50 text-purple-700 border border-purple-200 px-2.5 py-1 rounded-lg font-medium">
                {student.stream}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Read-only Info */}
      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <h3 className="text-sm font-semibold text-gray-900">Academic Information</h3>
        </div>
        <div className="divide-y divide-gray-50">
          {[
            { label: 'Student Code', value: student.student_code ?? '—' },
            { label: 'Batch', value: student.batch_name ?? '—' },
            { label: 'Class', value: student.class_level ? `Class ${student.class_level}` : '—' },
            { label: 'Stream', value: student.stream ?? '—' },
            { label: 'Admission Date', value: student.admission_date ? new Date(student.admission_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '—' },
          ].map(({ label, value }) => (
            <div key={label} className="flex items-center justify-between px-5 py-3">
              <span className="text-sm text-gray-500">{label}</span>
              <span className="text-sm font-medium text-gray-900">{value}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Editable Info */}
      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <h3 className="text-sm font-semibold text-gray-900">Contact Information</h3>
          <p className="text-xs text-gray-400 mt-0.5">You can update your phone and email address</p>
        </div>
        <div className="p-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Phone Number</label>
            <input
              type="tel" value={phone} onChange={e => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:border-transparent transition"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Email Address</label>
            <input
              type="email" value={email} onChange={e => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:border-transparent transition"
            />
          </div>
          <button
            onClick={handleSave} disabled={saving}
            className="w-full py-2.5 rounded-xl text-white text-sm font-semibold transition disabled:opacity-70 flex items-center justify-center gap-2"
            style={{ backgroundColor: accent }}
          >
            {saving ? (
              <><span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />Saving…</>
            ) : 'Save Changes'}
          </button>
        </div>
      </div>

      {/* Change Password Link */}
      <div className="bg-amber-50 border border-amber-200 rounded-2xl px-5 py-4 flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold text-amber-800">Password & Security</p>
          <p className="text-xs text-amber-600 mt-0.5">Keep your account secure with a strong password</p>
        </div>
        <a href="/dashboard/student/change-password"
          className="text-xs font-semibold text-amber-700 border border-amber-300 bg-white px-4 py-2 rounded-lg hover:bg-amber-50 transition">
          Change Password →
        </a>
      </div>
    </div>
  )
}
