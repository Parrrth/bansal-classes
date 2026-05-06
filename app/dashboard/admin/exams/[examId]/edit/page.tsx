'use client'

import { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()
const INPUT = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 transition bg-white'
const LABEL = 'block text-sm font-medium text-gray-700 mb-1'

type Batch = { id: string; name: string }

export default function EditExamPage() {
  const { examId } = useParams<{ examId: string }>()
  const router = useRouter()

  const [batches, setBatches] = useState<Batch[]>([])
  const [form, setForm] = useState({ name: '', date: '', max_marks: '', batch_id: '' })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    async function load() {
      const [{ data: exam }, { data: batchList }] = await Promise.all([
        supabase.from('exams').select('*').eq('id', examId).single(),
        supabase.from('batches').select('id, name').eq('is_active', true).order('name'),
      ])
      if (exam) {
        setForm({
          name: exam.name ?? '',
          date: exam.date ?? '',
          max_marks: exam.max_marks?.toString() ?? '100',
          batch_id: exam.batch_id ?? '',
        })
      }
      setBatches(batchList ?? [])
      setLoading(false)
    }
    load()
  }, [examId])

  function set(k: string, v: string) { setForm(p => ({ ...p, [k]: v })) }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name.trim() || !form.date || !form.batch_id) {
      setError('Name, date and batch are required.')
      return
    }
    setSaving(true); setError(''); setSuccess(false)
    const { error } = await supabase.from('exams').update({
      name: form.name.trim(),
      date: form.date,
      max_marks: form.max_marks ? parseInt(form.max_marks) : 100,
      batch_id: form.batch_id,
    }).eq('id', examId)

    if (error) { setError(error.message); setSaving(false); return }
    setSuccess(true)
    setSaving(false)
    setTimeout(() => router.push('/dashboard/admin/exams'), 1000)
  }

  if (loading) {
    return (
      <div className="max-w-xl mx-auto space-y-4 animate-pulse">
        <div className="h-6 bg-gray-200 rounded w-32" />
        <div className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-10 bg-gray-100 rounded-lg" />)}
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-xl mx-auto space-y-5">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-gray-400">
        <Link href="/dashboard/admin/exams" className="hover:text-gray-600 transition">Exams</Link>
        <span>→</span>
        <span className="text-gray-700 font-medium">Edit Exam</span>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl px-6 py-6 space-y-5">
        <h1 className="text-lg font-bold text-gray-900">Edit Exam Details</h1>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className={LABEL}>Exam Name *</label>
            <input value={form.name} onChange={e => set('name', e.target.value)}
              placeholder="e.g. Unit Test 1 – Physics" className={INPUT} />
          </div>
          <div>
            <label className={LABEL}>Batch *</label>
            <select value={form.batch_id} onChange={e => set('batch_id', e.target.value)} className={INPUT}>
              <option value="">Select batch…</option>
              {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={LABEL}>Date *</label>
              <input type="date" value={form.date} onChange={e => set('date', e.target.value)} className={INPUT} />
            </div>
            <div>
              <label className={LABEL}>Max Marks</label>
              <input type="number" value={form.max_marks} onChange={e => set('max_marks', e.target.value)}
                placeholder="100" className={INPUT} />
            </div>
          </div>

          {error && (
            <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>
          )}
          {success && (
            <p className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
              ✅ Saved. Redirecting…
            </p>
          )}

          <div className="flex gap-3 pt-1">
            <button type="submit" disabled={saving}
              className="px-5 py-2 bg-blue-700 text-white text-sm font-medium rounded-lg hover:bg-blue-800 disabled:opacity-50 transition">
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
            <Link href="/dashboard/admin/exams"
              className="px-5 py-2 text-sm text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50 transition">
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </div>
  )
}