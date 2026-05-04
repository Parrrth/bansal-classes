'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type Batch = { id: string; name: string | null }
type Exam = {
  id: string
  title: string
  subject: string | null
  exam_date: string | null
  total_marks: number | null
  batch_id: string | null
  is_published: boolean
  batches: { name: string | null }[] | null
}

export default function AdminExamsPage() {
  const [batches, setBatches] = useState<Batch[]>([])
  const [exams, setExams] = useState<Exam[]>([])
  const [form, setForm] = useState({ title: '', subject: '', exam_date: '', total_marks: '', batch_id: '' })
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)

  const loadAll = async () => {
    setLoading(true)
    const [batchRes, examRes] = await Promise.all([
      supabase.from('batches').select('id, name').eq('is_active', true).order('name'),
      supabase.from('exams').select('id, title, subject, exam_date, total_marks, batch_id, is_published, batches(name)').order('exam_date', { ascending: false }),
    ])
    setBatches((batchRes.data ?? []) as Batch[])
    setExams((examRes.data ?? []) as Exam[])
    setLoading(false)
  }

  useEffect(() => { loadAll() }, [])

  const set = (key: string, val: string) => setForm(f => ({ ...f, [key]: val }))

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.title.trim() || !form.batch_id) { setMessage('Title and batch are required.'); return }
    setSaving(true); setMessage('')

    const { error } = await supabase.from('exams').insert({
      title: form.title.trim(),
      subject: form.subject.trim() || null,
      exam_date: form.exam_date || null,
      total_marks: form.total_marks ? Number(form.total_marks) : null,
      batch_id: form.batch_id,
      is_published: false,
    })

    setSaving(false)
    if (error) { setMessage(error.message); return }
    setForm({ title: '', subject: '', exam_date: '', total_marks: '', batch_id: '' })
    setMessage('Exam created!')
    await loadAll()
  }

  const togglePublish = async (exam: Exam) => {
    await supabase.from('exams').update({ is_published: !exam.is_published }).eq('id', exam.id)
    await loadAll()
  }

  const deleteExam = async (id: string) => {
    if (!window.confirm('Delete this exam and all its marks?')) return
    await supabase.from('exam_results').delete().eq('exam_id', id)
    await supabase.from('exams').delete().eq('id', id)
    await loadAll()
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-800 mb-6">Exams & Results</h1>

      <form onSubmit={handleCreate} className="bg-white rounded-xl border border-gray-200 p-5 mb-8 space-y-4">
        <h2 className="font-semibold text-gray-700">Create New Exam</h2>

        {message && (
          <p className={`text-sm px-3 py-2 rounded-lg ${message.includes('!') ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'}`}>
            {message}
          </p>
        )}

        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">Exam Title *</label>
            <input value={form.title} onChange={e => set('title', e.target.value)} placeholder="e.g. Unit Test 1 – Physics"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Batch *</label>
            <select value={form.batch_id} onChange={e => set('batch_id', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500">
              <option value="">Select batch</option>
              {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Subject</label>
            <input value={form.subject} onChange={e => set('subject', e.target.value)} placeholder="e.g. Maths"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
            <input type="date" value={form.exam_date} onChange={e => set('exam_date', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Total Marks</label>
            <input type="number" value={form.total_marks} onChange={e => set('total_marks', e.target.value)} placeholder="e.g. 100"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>
        </div>

        <button type="submit" disabled={saving}
          className="bg-teal-600 text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-teal-700 disabled:opacity-50 transition">
          {saving ? 'Creating...' : 'Create Exam'}
        </button>
      </form>

      {loading ? (
        <div className="space-y-3">{[...Array(3)].map((_, i) => <div key={i} className="h-14 bg-gray-100 rounded-xl animate-pulse" />)}</div>
      ) : exams.length === 0 ? (
        <p className="text-center text-gray-400 py-10">No exams yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 uppercase text-xs tracking-wider">
              <tr>
                <th className="px-4 py-3 text-left">Exam</th>
                <th className="px-4 py-3 text-left">Batch</th>
                <th className="px-4 py-3 text-left">Date</th>
                <th className="px-4 py-3 text-left">Marks</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-left">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {exams.map(exam => (
                <tr key={exam.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-800">
                    {exam.title}
                    {exam.subject && <span className="ml-2 text-xs text-gray-400">· {exam.subject}</span>}
                  </td>
                  <td className="px-4 py-3 text-gray-500">{exam.batches?.[0]?.name ?? '—'}</td>
                  <td className="px-4 py-3 text-gray-500">
                    {exam.exam_date ? new Date(exam.exam_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
                  </td>
                  <td className="px-4 py-3 text-gray-500">{exam.total_marks ?? '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${exam.is_published ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                      {exam.is_published ? 'Published' : 'Draft'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-3 text-sm">
                      <Link href={`/dashboard/admin/exams/${exam.id}/marks`} className="text-teal-600 hover:underline">Enter Marks</Link>
                      <button onClick={() => togglePublish(exam)} className="text-gray-500 hover:text-gray-700">
                        {exam.is_published ? 'Unpublish' : 'Publish'}
                      </button>
                      <button onClick={() => deleteExam(exam.id)} className="text-red-400 hover:text-red-600">Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}