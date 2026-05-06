'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()
const INPUT = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 transition bg-white'

type Exam = {
  id: string
  name: string
  date: string
  max_marks: number
  batch_id: string
  batch_name?: string
  result_count?: number
}

type Batch = { id: string; name: string }

const EMPTY = { name: '', date: '', max_marks: '', batch_id: '' }

export default function ExamsPage() {
  const [exams, setExams] = useState<Exam[]>([])
  const [batches, setBatches] = useState<Batch[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [batchFilter, setBatchFilter] = useState('')
  const [deleting, setDeleting] = useState<string | null>(null)

  async function load() {
    const [{ data: examList }, { data: batchList }, { data: marksCounts }] = await Promise.all([
      supabase.from('exams').select('id, name, date, max_marks, batch_id, batches(name)').order('date', { ascending: false }),
      supabase.from('batches').select('id, name').eq('is_active', true).order('name'),
      supabase.from('marks').select('exam_id'),
    ])

    const countMap = new Map<string, number>()
    ;(marksCounts ?? []).forEach((m: any) => {
      countMap.set(m.exam_id, (countMap.get(m.exam_id) ?? 0) + 1)
    })

    setExams((examList ?? []).map((e: any) => ({
      id: e.id,
      name: e.name,
      date: e.date,
      max_marks: e.max_marks,
      batch_id: e.batch_id,
      batch_name: e.batches?.name ?? '—',
      result_count: countMap.get(e.id) ?? 0,
    })))
    setBatches(batchList ?? [])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  function set(k: string, v: string) { setForm(p => ({ ...p, [k]: v })) }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name.trim() || !form.date || !form.batch_id) {
      setError('Name, date and batch are required.')
      return
    }
    setSaving(true); setError('')
    const { error } = await supabase.from('exams').insert({
      name: form.name.trim(),
      date: form.date,
      max_marks: form.max_marks ? parseInt(form.max_marks) : 100,
      batch_id: form.batch_id,
    })
    if (error) { setError(error.message); setSaving(false); return }
    setForm(EMPTY); setShowForm(false); load()
    setSaving(false)
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this exam and all its marks? This cannot be undone.')) return
    setDeleting(id)
    await supabase.from('marks').delete().eq('exam_id', id)
    await supabase.from('exams').delete().eq('id', id)
    setExams(prev => prev.filter(e => e.id !== id))
    setDeleting(null)
  }

  const filtered = batchFilter
    ? exams.filter(e => e.batch_id === batchFilter)
    : exams

  return (
    <div className="space-y-5 max-w-5xl mx-auto">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Exams & Results</h1>
          <p className="text-sm text-gray-500 mt-0.5">{filtered.length} exams</p>
        </div>
        <button
          onClick={() => { setShowForm(p => !p); setError('') }}
          className="px-4 py-2 bg-blue-700 text-white text-sm font-medium rounded-lg hover:bg-blue-800 transition"
        >
          {showForm ? 'Cancel' : '+ New Exam'}
        </button>
      </div>

      {/* Create form */}
      {showForm && (
        <form onSubmit={handleCreate}
          className="bg-white border border-blue-200 rounded-xl px-6 py-5 space-y-4">
          <p className="text-sm font-semibold text-gray-700">Create New Exam</p>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Exam Name *</label>
              <input value={form.name} onChange={e => set('name', e.target.value)}
                placeholder="e.g. Unit Test 1 – Physics" className={INPUT} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Batch *</label>
              <select value={form.batch_id} onChange={e => set('batch_id', e.target.value)} className={INPUT}>
                <option value="">Select batch…</option>
                {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Date *</label>
              <input type="date" value={form.date} onChange={e => set('date', e.target.value)} className={INPUT} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Max Marks <span className="text-gray-400 font-normal">(default 100)</span>
              </label>
              <input type="number" value={form.max_marks} onChange={e => set('max_marks', e.target.value)}
                placeholder="100" className={INPUT} />
            </div>
          </div>
          {error && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
          <div className="flex gap-3">
            <button type="submit" disabled={saving}
              className="px-4 py-2 bg-blue-700 text-white text-sm font-medium rounded-lg hover:bg-blue-800 disabled:opacity-50 transition">
              {saving ? 'Creating…' : 'Create Exam'}
            </button>
            <button type="button" onClick={() => { setShowForm(false); setError('') }}
              className="px-4 py-2 text-sm text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50 transition">
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Filter */}
      <div className="flex items-center gap-3">
        <select value={batchFilter} onChange={e => setBatchFilter(e.target.value)}
          className="px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition">
          <option value="">All Batches</option>
          {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </div>

      {/* Exams table */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                <th className="text-left px-5 py-3">Exam</th>
                <th className="text-left px-4 py-3 hidden sm:table-cell">Batch</th>
                <th className="text-left px-4 py-3 hidden md:table-cell">Date</th>
                <th className="text-left px-4 py-3 hidden md:table-cell">Max Marks</th>
                <th className="text-left px-4 py-3">Results</th>
                <th className="text-right px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {loading && [...Array(4)].map((_, i) => (
                <tr key={i} className="animate-pulse">
                  <td className="px-5 py-4"><div className="h-4 bg-gray-200 rounded w-40" /></td>
                  <td className="px-4 py-4 hidden sm:table-cell"><div className="h-4 bg-gray-100 rounded w-24" /></td>
                  <td className="px-4 py-4 hidden md:table-cell"><div className="h-4 bg-gray-100 rounded w-20" /></td>
                  <td className="px-4 py-4 hidden md:table-cell"><div className="h-4 bg-gray-100 rounded w-12" /></td>
                  <td className="px-4 py-4"><div className="h-4 bg-gray-100 rounded w-16" /></td>
                  <td className="px-5 py-4"><div className="h-4 bg-gray-100 rounded w-24 ml-auto" /></td>
                </tr>
              ))}
              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-gray-400 text-sm">
                    No exams found. Create your first exam above.
                  </td>
                </tr>
              )}
              {!loading && filtered.map(exam => (
                <tr key={exam.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-5 py-4">
                    <p className="font-medium text-gray-900">{exam.name}</p>
                    <p className="text-xs text-gray-400 sm:hidden">{exam.batch_name}</p>
                  </td>
                  <td className="px-4 py-4 hidden sm:table-cell">
                    <span className="text-xs bg-purple-50 text-purple-700 px-2 py-0.5 rounded-full font-medium">
                      {exam.batch_name}
                    </span>
                  </td>
                  <td className="px-4 py-4 hidden md:table-cell text-gray-600">
                    {new Date(exam.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </td>
                  <td className="px-4 py-4 hidden md:table-cell text-gray-600 tabular-nums">
                    {exam.max_marks}
                  </td>
                  <td className="px-4 py-4">
                    {exam.result_count && exam.result_count > 0 ? (
                      <span className="text-xs bg-green-50 text-green-700 px-2 py-0.5 rounded-full font-medium">
                        {exam.result_count} entered
                      </span>
                    ) : (
                      <span className="text-xs bg-amber-50 text-amber-600 px-2 py-0.5 rounded-full font-medium">
                        Pending
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center justify-end gap-3 text-xs">
                      <Link href={`/dashboard/admin/exams/${exam.id}/marks`}
                        className="text-blue-600 hover:underline font-medium">
                        Enter Marks
                      </Link>
                      <span className="text-gray-200">|</span>
                      <Link href={`/dashboard/admin/exams/${exam.id}/edit`}
                        className="text-gray-500 hover:underline">
                        Edit
                      </Link>
                      <span className="text-gray-200">|</span>
                      <button
                        onClick={() => handleDelete(exam.id)}
                        disabled={deleting === exam.id}
                        className="text-red-500 hover:underline disabled:opacity-40"
                      >
                        {deleting === exam.id ? '…' : 'Delete'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}