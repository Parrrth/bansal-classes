'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

export default function CreateStudentPage() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [studentCode, setStudentCode] = useState('')
  const [email, setEmail] = useState('')
  const [tempPassword, setTempPassword] = useState('')
  const [batchId, setBatchId] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !email.trim() || !tempPassword.trim()) {
      setMessage('Name, email and temporary password are required.')
      return
    }

    setSaving(true)
    setMessage('')

    const res = await fetch('/api/admin/create-student-auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: name.trim(),
        email: email.trim(),
        student_code: studentCode.trim() || null,
        batch_id: batchId.trim() || null,
        temp_password: tempPassword.trim(),
      }),
    })

    const json = await res.json()
    setSaving(false)

    if (!res.ok) {
      setMessage(json.error ?? 'Failed to create student.')
      return
    }

    setMessage('Student created successfully! Redirecting...')
    setTimeout(() => router.push('/dashboard/admin/students'), 1200)
  }

  return (
    <div className="p-6 max-w-xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-800 mb-6">Add New Student</h1>

      {message && (
        <p className={`mb-4 text-sm px-4 py-2 rounded-lg ${message.includes('success') ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'}`}>
          {message}
        </p>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Full Name *" value={name} onChange={setName} placeholder="Rahul Sharma" />
        <Field label="Email *" type="email" value={email} onChange={setEmail} placeholder="rahul@example.com" />
        <Field label="Temporary Password *" type="password" value={tempPassword} onChange={setTempPassword} placeholder="Min 6 characters" />
        <Field label="Student Code" value={studentCode} onChange={setStudentCode} placeholder="e.g. BSL2025001" />
        <Field label="Batch ID" value={batchId} onChange={setBatchId} placeholder="UUID of the batch (optional)" />

        <div className="flex gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="bg-teal-600 text-white px-6 py-2 rounded-lg font-medium hover:bg-teal-700 disabled:opacity-50 transition"
          >
            {saving ? 'Creating...' : 'Create Student'}
          </button>
          <button
            type="button"
            onClick={() => router.push('/dashboard/admin/students')}
            className="px-6 py-2 rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50 transition"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  )
}

function Field({ label, value, onChange, placeholder, type = 'text' }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <input
        type={type}
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
      />
    </div>
  )
}
