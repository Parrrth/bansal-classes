// app/dashboard/admin/students/[studentId]/edit/page.tsx
'use client'

import { useState, useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type Batch = { id: string; name: string }

export default function EditStudentPage() {
  const router = useRouter()
  const { studentId } = useParams<{ studentId: string }>()

  const [batches, setBatches] = useState<Batch[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    parent_name: '',
    parent_phone: '',
    batch_id: '',
    login_id: '',
    is_active: true,
  })

  useEffect(() => {
    async function load() {
      const [{ data: student }, { data: batchList }] = await Promise.all([
        supabase
          .from('users')
          .select(`id, name, email, phone, address, parent_name, parent_phone,
                   login_id, is_active,
                   batch_enrollments(batch_id, batches(name))`)
          .eq('id', studentId)
          .single(),
        supabase.from('batches').select('id, name').order('name'),
      ])

      if (student) {
        setForm({
          name: student.name ?? '',
          email: student.email ?? '',
          phone: student.phone ?? '',
          address: student.address ?? '',
          parent_name: student.parent_name ?? '',
          parent_phone: student.parent_phone ?? '',
          batch_id: student.batch_enrollments?.[0]?.batch_id ?? '',
          login_id: student.login_id ?? '',
          is_active: student.is_active ?? true,
        })
      }
      setBatches(batchList ?? [])
      setLoading(false)
    }
    load()
  }, [studentId])

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) {
    const { name, value, type } = e.target
    setForm(f => ({
      ...f,
      [name]: type === 'checkbox' ? (e.target as HTMLInputElement).checked : value,
    }))
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError('')
    setSuccess('')

    const { error: updateError } = await supabase
      .from('users')
      .update({
        name: form.name.trim(),
        phone: form.phone.trim() || null,
        address: form.address.trim() || null,
        parent_name: form.parent_name.trim() || null,
        parent_phone: form.parent_phone.trim() || null,
        login_id: form.login_id.trim() || form.email,
        is_active: form.is_active,
      })
      .eq('id', studentId)

    if (updateError) {
      setError(updateError.message)
      setSaving(false)
      return
    }

    // Update batch enrollment if changed
    if (form.batch_id) {
      // Upsert enrollment
      await supabase.from('batch_enrollments').upsert(
        { user_id: studentId, batch_id: form.batch_id },
        { onConflict: 'user_id' }
      )
    } else {
      // Remove enrollment if cleared
      await supabase.from('batch_enrollments').delete().eq('user_id', studentId)
    }

    setSuccess('Student updated successfully.')
    setSaving(false)
    setTimeout(() => router.push('/dashboard/admin/students'), 1200)
  }

  async function handleResetPassword() {
    setResetting(true)
    setError('')
    const newPassword = 'Bansal@' + Math.floor(1000 + Math.random() * 9000)
    const res = await fetch('/api/admin/reset-student-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: studentId, new_password: newPassword }),
    })
    const result = await res.json()
    if (!res.ok) {
      setError(result.error ?? 'Reset failed.')
    } else {
      setSuccess(`Password reset to: ${newPassword} — share this with the student.`)
    }
    setResetting(false)
  }

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto space-y-4 animate-pulse">
        <div className="h-8 bg-gray-200 rounded w-48" />
        <div className="h-96 bg-gray-200 rounded-xl" />
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">

      {/* Header */}
      <div className="flex items-center gap-3">
        <Link href="/dashboard/admin/students"
              className="text-gray-400 hover:text-gray-600 transition">
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7"/>
          </svg>
        </Link>
        <div>
          <h1 className="text-xl font-bold text-gray-900">Edit Student</h1>
          <p className="text-sm text-gray-500">{form.email}</p>
        </div>
      </div>

      <form onSubmit={handleSave} className="bg-white rounded-xl border border-gray-200 overflow-hidden">

        {/* Personal Info */}
        <div className="px-6 py-5 border-b border-gray-100">
          <h2 className="text-sm font-semibold text-gray-900 mb-4">Personal Information</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
              <input name="name" type="text" required value={form.name} onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
                           focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input name="email" type="email" value={form.email} disabled
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm bg-gray-50 text-gray-500 cursor-not-allowed" />
              <p className="text-xs text-gray-400 mt-1">Email cannot be changed here</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
              <input name="phone" type="tel" value={form.phone} onChange={handleChange}
                placeholder="9876543210"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
                           focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
              <textarea name="address" rows={2} value={form.address} onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
                           focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
            </div>
          </div>
        </div>

        {/* Parent Info */}
        <div className="px-6 py-5 border-b border-gray-100">
          <h2 className="text-sm font-semibold text-gray-900 mb-4">Parent / Guardian</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Parent Name</label>
              <input name="parent_name" type="text" value={form.parent_name} onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
                           focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Parent Phone</label>
              <input name="parent_phone" type="tel" value={form.parent_phone} onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
                           focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
          </div>
        </div>

        {/* Enrollment */}
        <div className="px-6 py-5 border-b border-gray-100">
          <h2 className="text-sm font-semibold text-gray-900 mb-4">Enrollment & Access</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Batch</label>
              <select name="batch_id" value={form.batch_id} onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
                           focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
                <option value="">— No batch —</option>
                {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Login ID</label>
              <input name="login_id" type="text" value={form.login_id} onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
                           focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div className="sm:col-span-2 flex items-center gap-3">
              <input type="checkbox" id="is_active" name="is_active"
                checked={form.is_active} onChange={handleChange}
                className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500" />
              <label htmlFor="is_active" className="text-sm text-gray-700">
                Account is active (student can log in)
              </label>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="px-6 py-4 bg-gray-50 space-y-3">
          {error && (
            <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>
          )}
          {success && (
            <p className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2">✅ {success}</p>
          )}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleResetPassword}
              disabled={resetting}
              className="text-sm text-amber-700 bg-amber-50 border border-amber-200 px-4 py-2
                         rounded-lg hover:bg-amber-100 transition disabled:opacity-50"
            >
              {resetting ? 'Resetting…' : '🔑 Reset Password'}
            </button>
            <div className="flex gap-3">
              <Link href="/dashboard/admin/students"
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border
                           border-gray-300 rounded-lg hover:bg-gray-50 transition">
                Cancel
              </Link>
              <button type="submit" disabled={saving}
                className="px-5 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg
                           hover:bg-blue-800 transition disabled:opacity-60 flex items-center gap-2">
                {saving && (
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"/>
                  </svg>
                )}
                {saving ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  )
}