'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type Batch = { id: string; name: string | null }

export default function EditStudentPage() {
  const { studentId } = useParams<{ studentId: string }>()
  const router = useRouter()

  const [name, setName] = useState('')
  const [studentCode, setStudentCode] = useState('')
  const [batchId, setBatchId] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [batches, setBatches] = useState<Batch[]>([])
  const [saving, setSaving] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [newTempPassword, setNewTempPassword] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      const [studentRes, batchRes] = await Promise.all([
        supabase.from('students').select('name, student_code, batch_id, is_active').eq('id', studentId).single(),
        supabase.from('batches').select('id, name').eq('is_active', true).order('name'),
      ])

      if (studentRes.data) {
        setName(studentRes.data.name ?? '')
        setStudentCode(studentRes.data.student_code ?? '')
        setBatchId(studentRes.data.batch_id ?? '')
        setIsActive(studentRes.data.is_active ?? true)
      }

      setBatches((batchRes.data ?? []) as Batch[])
      setLoading(false)
    }
    load()
  }, [studentId])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true); setMessage('')

    const { error } = await supabase
      .from('students')
      .update({
        name: name.trim(),
        student_code: studentCode.trim() || null,
        batch_id: batchId || null,
        is_active: isActive,
      })
      .eq('id', studentId)

    setSaving(false)
    if (error) { setMessage(error.message); return }
    setMessage('Student updated successfully!')
    setTimeout(() => router.push('/dashboard/admin/students'), 1200)
  }

  const handleResetPassword = async () => {
    if (!newTempPassword.trim()) { setMessage('Enter a new temporary password.'); return }
    setResetting(true); setMessage('')

    const res = await fetch('/api/admin/reset-student-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ student_id: studentId, new_password: newTempPassword.trim() }),
    })

    const json = await res.json()
    setResetting(false)
    setMessage(res.ok ? 'Password reset successfully!' : (json.error ?? 'Failed to reset password.'))
    if (res.ok) setNewTempPassword('')
  }

  if (loading) {
    return <div className="p-6 max-w-xl mx-auto space-y-4">{[...Array(4)].map((_, i) => <div key={i} className="h-10 bg-gray-100 rounded-lg animate-pulse" />)}</div>
  }

  return (
    <div className="p-6 max-w-xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => router.push('/dashboard/admin/students')} className="text-gray-400 hover:text-gray-600 text-sm">← Back</button>
        <h1 className="text-2xl font-bold text-gray-800">Edit Student</h1>
      </div>

      {message && (
        <p className={`mb-4 text-sm px-4 py-2 rounded-lg ${message.includes('success') ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'}`}>
          {message}
        </p>
      )}

      <form onSubmit={handleSave} className="bg-white rounded-xl border border-gray-200 p-5 space-y-4 mb-6">
        <h2 className="font-semibold text-gray-700">Profile Details</h2>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
          <input value={name} onChange={e => setName(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500" />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Student Code</label>
          <input value={studentCode} onChange={e => setStudentCode(e.target.value)} placeholder="e.g. BSL2025001"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500" />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Batch</label>
          <select value={batchId} onChange={e => setBatchId(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500">
            <option value="">— No Batch —</option>
            {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </div>

        <label className="flex items-center gap-2 cursor-pointer text-sm text-gray-700">
          <input type="checkbox" checked={isActive} onChange={e => setIsActive(e.target.checked)} className="rounded accent-teal-600" />
          Active student
        </label>

        <div className="flex gap-3 pt-1">
          <button type="submit" disabled={saving}
            className="bg-teal-600 text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-teal-700 disabled:opacity-50 transition">
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
          <button type="button" onClick={() => router.push('/dashboard/admin/students')}
            className="px-5 py-2 rounded-lg border border-gray-300 text-sm text-gray-600 hover:bg-gray-50 transition">
            Cancel
          </button>
        </div>
      </form>

      <div className="bg-white rounded-xl border border-orange-200 p-5 space-y-3">
        <h2 className="font-semibold text-orange-700">Reset Password</h2>
        <p className="text-xs text-gray-500">This will set a new temporary password and force the student to change it on next login.</p>
        <div className="flex gap-3">
          <input
            type="text"
            value={newTempPassword}
            onChange={e => setNewTempPassword(e.target.value)}
            placeholder="New temporary password"
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
          />
          <button onClick={handleResetPassword} disabled={resetting}
            className="bg-orange-500 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-orange-600 disabled:opacity-50 transition">
            {resetting ? 'Resetting...' : 'Reset'}
          </button>
        </div>
      </div>
    </div>
  )
}