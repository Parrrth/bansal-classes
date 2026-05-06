// app/dashboard/admin/batches/page.tsx
'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type Batch = {
  id: string
  name: string
  academic_year: string | null
  description: string | null
  class_level: string | null
  stream: string | null
  max_students: number | null
  is_active: boolean
  created_at: string
  student_count?: number
}

const CLASSES = ['6th', '7th', '8th', '9th', '10th', '11th', '12th', 'Dropper', 'Mixed', 'Other']
const STREAMS = ['PCM', 'PCB', 'PCMB', 'Commerce', 'Arts', 'Foundation', 'Mixed', 'Other']

const emptyForm = {
  name: '', academic_year: '', description: '',
  class_level: '', stream: '', max_students: '', is_active: true,
}

export default function BatchesPage() {
  const [batches, setBatches] = useState<Batch[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState({ ...emptyForm })

  useEffect(() => { loadData() }, [])

  async function loadData() {
    setLoading(true)
    const { data } = await supabase
      .from('batches')
      .select('id, name, academic_year, description, class_level, stream, max_students, is_active, created_at')
      .order('created_at', { ascending: false })

    // Get student count per batch
    const batchList = data ?? []
    const counts: Record<string, number> = {}
    if (batchList.length > 0) {
      const { data: studentData } = await supabase
        .from('students')
        .select('batch_id')
        .in('batch_id', batchList.map(b => b.id))

      ;(studentData ?? []).forEach((s: any) => {
        if (s.batch_id) counts[s.batch_id] = (counts[s.batch_id] ?? 0) + 1
      })
    }

    setBatches(batchList.map(b => ({ ...b, student_count: counts[b.id] ?? 0 })))
    setLoading(false)
  }

  function setF(field: string, value: any) {
    setForm(prev => ({ ...prev, [field]: value }))
  }

  function openCreate() {
    setForm({ ...emptyForm })
    setEditingId(null)
    setShowForm(true)
  }

  function openEdit(b: Batch) {
    setForm({
      name:          b.name ?? '',
      academic_year: b.academic_year ?? '',
      description:   b.description ?? '',
      class_level:   b.class_level ?? '',
      stream:        b.stream ?? '',
      max_students:  b.max_students?.toString() ?? '',
      is_active:     b.is_active ?? true,
    })
    setEditingId(b.id)
    setShowForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name.trim()) { setMessage({ type: 'error', text: 'Batch name is required.' }); return }

    setSaving(true)
    setMessage(null)

    const payload = {
      name:          form.name.trim(),
      academic_year: form.academic_year.trim() || null,
      description:   form.description.trim() || null,
      class_level:   form.class_level || null,
      stream:        form.stream || null,
      max_students:  form.max_students ? parseInt(form.max_students) : null,
      is_active:     form.is_active,
    }

    const { error } = editingId
      ? await supabase.from('batches').update(payload).eq('id', editingId)
      : await supabase.from('batches').insert(payload)

    if (error) {
      setMessage({ type: 'error', text: error.message })
    } else {
      setMessage({ type: 'success', text: editingId ? 'Batch updated.' : 'Batch created.' })
      setShowForm(false)
      setEditingId(null)
      setForm({ ...emptyForm })
      loadData()
    }
    setSaving(false)
    setTimeout(() => setMessage(null), 4000)
  }

  async function handleDelete(b: Batch) {
    if (!confirm(`Delete batch "${b.name}"? Students in this batch will be unassigned.`)) return
    setDeleting(b.id)
    const { error } = await supabase.from('batches').delete().eq('id', b.id)
    if (error) {
      setMessage({ type: 'error', text: error.message })
    } else {
      setBatches(prev => prev.filter(x => x.id !== b.id))
      setMessage({ type: 'success', text: `"${b.name}" deleted.` })
    }
    setDeleting(null)
    setTimeout(() => setMessage(null), 4000)
  }

  return (
    <div className="space-y-5 max-w-5xl mx-auto">

      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Batches</h1>
          <p className="text-sm text-gray-500 mt-0.5">{batches.length} batch{batches.length !== 1 ? 'es' : ''}</p>
        </div>
        <button onClick={openCreate}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 text-white
                           text-sm font-semibold rounded-lg hover:bg-blue-800 transition">
          + New Batch
        </button>
      </div>

      {/* Message */}
      {message && (
        <div className={`px-4 py-3 rounded-lg text-sm border ${
          message.type === 'success'
            ? 'bg-green-50 text-green-700 border-green-100'
            : 'bg-red-50 text-red-700 border-red-100'
        }`}>{message.text}</div>
      )}

      {/* ── Form (create / edit) ── */}
      {showForm && (
        <div className="bg-white border border-blue-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-800">
              {editingId ? 'Edit Batch' : 'Create New Batch'}
            </h2>
            <button onClick={() => { setShowForm(false); setEditingId(null) }}
                    className="text-gray-400 hover:text-gray-600 text-lg leading-none">✕</button>
          </div>
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Batch Name *</label>
                <input type="text" value={form.name} onChange={e => setF('name', e.target.value)}
                       placeholder="e.g. JEE 2025 - Batch A" className={inputCls} required />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Academic Year</label>
                <input type="text" value={form.academic_year}
                       onChange={e => setF('academic_year', e.target.value)}
                       placeholder="e.g. 2024-25" className={inputCls} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Class</label>
                <select value={form.class_level} onChange={e => setF('class_level', e.target.value)}
                        className={inputCls}>
                  <option value="">Select</option>
                  {CLASSES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Stream</label>
                <select value={form.stream} onChange={e => setF('stream', e.target.value)}
                        className={inputCls}>
                  <option value="">Select</option>
                  {STREAMS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Max Students</label>
                <input type="number" value={form.max_students}
                       onChange={e => setF('max_students', e.target.value)}
                       placeholder="e.g. 40" min="1" className={inputCls} />
              </div>
              <div className="flex items-end pb-1">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input type="checkbox" checked={form.is_active}
                         onChange={e => setF('is_active', e.target.checked)} />
                  Batch is active
                </label>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
              <textarea value={form.description} onChange={e => setF('description', e.target.value)}
                        rows={2} placeholder="Optional notes about this batch"
                        className={inputCls} />
            </div>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button type="button" onClick={() => { setShowForm(false); setEditingId(null) }}
                      className="text-sm text-gray-500 hover:text-gray-700">
                Cancel
              </button>
              <button type="submit" disabled={saving}
                      className="px-5 py-2 bg-blue-700 text-white text-sm font-semibold
                                 rounded-lg hover:bg-blue-800 transition
                                 disabled:opacity-60 flex items-center gap-2">
                {saving ? (
                  <>
                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10"
                              stroke="currentColor" strokeWidth="4"/>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"/>
                    </svg>
                    Saving…
                  </>
                ) : editingId ? 'Save Changes' : 'Create Batch'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── Batch list ── */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="divide-y divide-gray-50">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-4 animate-pulse">
                <div className="h-10 w-10 rounded-lg bg-gray-200 flex-shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3.5 bg-gray-200 rounded w-48" />
                  <div className="h-3 bg-gray-100 rounded w-32" />
                </div>
              </div>
            ))}
          </div>
        ) : batches.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-gray-400">
            <span className="text-4xl mb-3">📚</span>
            <p className="text-sm font-medium text-gray-500">No batches yet</p>
            <p className="text-xs mt-1">Create your first batch to get started</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {batches.map(b => (
              <div key={b.id}
                   className="flex items-center gap-4 px-5 py-4 hover:bg-gray-50 transition">
                {/* Icon */}
                <div className={`h-10 w-10 rounded-lg flex items-center justify-center
                                 text-xl flex-shrink-0
                                 ${b.is_active ? 'bg-purple-50' : 'bg-gray-100'}`}>
                  📚
                </div>
                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-semibold text-gray-900">{b.name}</p>
                    {b.academic_year && (
                      <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                        {b.academic_year}
                      </span>
                    )}
                    <span className={`text-xs px-2 py-0.5 rounded-full border
                      ${b.is_active
                        ? 'bg-green-50 text-green-700 border-green-100'
                        : 'bg-gray-100 text-gray-500 border-gray-200'
                      }`}>
                      {b.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                    {b.class_level && <span className="text-xs text-gray-500">Class {b.class_level}</span>}
                    {b.stream && <span className="text-xs text-gray-500">{b.stream}</span>}
                    <span className="text-xs text-blue-600 font-medium">
                      {b.student_count} student{b.student_count !== 1 ? 's' : ''}
                    </span>
                    {b.max_students && (
                      <span className="text-xs text-gray-400">/ {b.max_students} max</span>
                    )}
                  </div>
                  {b.description && (
                    <p className="text-xs text-gray-400 mt-0.5 truncate">{b.description}</p>
                  )}
                </div>
                {/* Actions */}
                <div className="flex items-center gap-3 flex-shrink-0">
                  <button onClick={() => openEdit(b)}
                          className="text-xs text-blue-600 hover:underline font-medium">
                    Edit
                  </button>
                  <button onClick={() => handleDelete(b)} disabled={deleting === b.id}
                          className="text-xs text-red-500 hover:underline font-medium
                                     disabled:opacity-50">
                    {deleting === b.id ? '…' : 'Delete'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

const inputCls = `w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
                  focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent
                  transition bg-white`