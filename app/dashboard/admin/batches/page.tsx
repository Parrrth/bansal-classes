// app/dashboard/admin/batches/page.tsx
'use client'

import { useEffect, useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type Batch = {
  id: string
  name: string
  academic_year: string | null
  description: string | null
  capacity: number | null
  is_active: boolean
  start_date: string | null
  end_date: string | null
  subject: string | null
  created_at: string
}

type Student = {
  id: string
  name: string
  student_code: string | null
  batch_id: string | null
}

const EMPTY_FORM = {
  name: '', academic_year: '', description: '',
  capacity: '', is_active: true, start_date: '', end_date: '', subject: ''
}

export default function BatchesPage() {
  const [batches, setBatches] = useState<Batch[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [selectedBatch, setSelectedBatch] = useState<Batch | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [assigning, setAssigning] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [editId, setEditId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState('')

  useEffect(() => { load() }, [])

  async function load() {
    const [{ data: b }, { data: s }] = await Promise.all([
      supabase.from('batches').select('*').order('name'),
      supabase.from('students').select('id, name, student_code, batch_id').order('name'),
    ])
    setBatches(b ?? [])
    setStudents(s ?? [])
  }

  function showMsg(type: 'success' | 'error', text: string) {
    setMessage({ type, text })
    setTimeout(() => setMessage(null), 4000)
  }

  function startCreate() {
    setEditId(null)
    setForm(EMPTY_FORM)
    setShowForm(true)
  }

  function startEdit(b: Batch, e: React.MouseEvent) {
    e.stopPropagation()
    setEditId(b.id)
    setForm({
      name: b.name,
      academic_year: b.academic_year ?? '',
      description: b.description ?? '',
      capacity: b.capacity?.toString() ?? '',
      is_active: b.is_active,
      start_date: b.start_date ?? '',
      end_date: b.end_date ?? '',
      subject: b.subject ?? '',
    })
    setShowForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function handleSave() {
    if (!form.name.trim()) { showMsg('error', 'Batch name is required.'); return }
    setSaving(true)
    const payload = {
      name: form.name.trim(),
      academic_year: form.academic_year.trim() || null,
      description: form.description.trim() || null,
      capacity: form.capacity ? parseInt(form.capacity) : null,
      is_active: form.is_active,
      start_date: form.start_date || null,
      end_date: form.end_date || null,
      subject: form.subject.trim() || null,
    }
    const { error } = editId
      ? await supabase.from('batches').update(payload).eq('id', editId)
      : await supabase.from('batches').insert(payload)
    if (error) { showMsg('error', error.message); setSaving(false); return }
    setShowForm(false)
    setEditId(null)
    showMsg('success', editId ? 'Batch updated.' : 'Batch created.')
    await load()
    setSaving(false)
  }

  async function handleDelete(b: Batch, e: React.MouseEvent) {
    e.stopPropagation()
    const count = students.filter(s => s.batch_id === b.id).length
    if (count > 0) {
      showMsg('error', `Cannot delete "${b.name}" — it has ${count} student(s). Remove or reassign them first.`)
      return
    }
    if (!confirm(`Delete batch "${b.name}"? This cannot be undone.`)) return
    setDeleting(b.id)
    const { error } = await supabase.from('batches').delete().eq('id', b.id)
    if (error) showMsg('error', error.message)
    else {
      showMsg('success', `"${b.name}" deleted.`)
      if (selectedBatch?.id === b.id) setSelectedBatch(null)
      await load()
    }
    setDeleting(null)
  }

  async function toggleActive(b: Batch, e: React.MouseEvent) {
    e.stopPropagation()
    await supabase.from('batches').update({ is_active: !b.is_active }).eq('id', b.id)
    await load()
  }

  async function assignStudent(studentId: string, batchId: string | null) {
    setAssigning(true)
    // Direct update via students table (batch_id column)
    const { error } = await supabase
      .from('students')
      .update({ batch_id: batchId })
      .eq('id', studentId)
    if (error) showMsg('error', error.message)
    await load()
    setAssigning(false)
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return batches.filter(b => {
      const matchSearch = !q || [b.name, b.academic_year, b.subject, b.description]
        .some(v => v?.toLowerCase().includes(q))
      const matchStatus = !filterStatus ||
        (filterStatus === 'active' && b.is_active) ||
        (filterStatus === 'inactive' && !b.is_active)
      return matchSearch && matchStatus
    })
  }, [batches, search, filterStatus])

  const batchStudents = selectedBatch ? students.filter(s => s.batch_id === selectedBatch.id) : []
  const unassignedStudents = students.filter(s => !s.batch_id)

  return (
    <div className="space-y-5 max-w-6xl mx-auto">

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Batches</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {batches.length} batch{batches.length !== 1 ? 'es' : ''} ·{' '}
            {batches.filter(b => b.is_active).length} active
          </p>
        </div>
        <button
          onClick={startCreate}
          className="px-4 py-2 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition"
        >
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

      {/* Create / Edit form */}
      {showForm && (
        <div className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
            {editId ? 'Edit Batch' : 'New Batch'}
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Batch Name *</label>
              <input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                placeholder="e.g. 11th NEET Batch A" className={INPUT} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Subject / Stream</label>
              <input value={form.subject} onChange={e => setForm(p => ({ ...p, subject: e.target.value }))}
                placeholder="e.g. NEET, JEE, Foundation" className={INPUT} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Academic Year</label>
              <input value={form.academic_year} onChange={e => setForm(p => ({ ...p, academic_year: e.target.value }))}
                placeholder="e.g. 2025-26" className={INPUT} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Capacity</label>
              <input type="number" value={form.capacity} onChange={e => setForm(p => ({ ...p, capacity: e.target.value }))}
                placeholder="Max students" className={INPUT} min={1} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
              <select value={form.is_active ? 'active' : 'inactive'}
                onChange={e => setForm(p => ({ ...p, is_active: e.target.value === 'active' }))}
                className={INPUT}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
              <input type="date" value={form.start_date} onChange={e => setForm(p => ({ ...p, start_date: e.target.value }))}
                className={INPUT} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
              <input type="date" value={form.end_date} onChange={e => setForm(p => ({ ...p, end_date: e.target.value }))}
                className={INPUT} />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
              rows={2} className={INPUT + ' resize-none'} placeholder="Optional notes about this batch" />
          </div>
          <div className="flex gap-3 pt-2">
            <button onClick={handleSave} disabled={saving}
              className="px-5 py-2 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 disabled:opacity-60 transition">
              {saving ? 'Saving…' : editId ? 'Update Batch' : 'Create Batch'}
            </button>
            <button onClick={() => { setShowForm(false); setEditId(null) }}
              className="px-5 py-2 text-sm text-gray-500 hover:text-gray-700 transition">Cancel</button>
          </div>
        </div>
      )}

      {/* Search & filter */}
      <div className="bg-white border border-gray-200 rounded-xl p-4">
        <div className="grid sm:grid-cols-2 gap-3">
          <input type="text" placeholder="Search batches…"
            value={search} onChange={e => setSearch(e.target.value)}
            className={INPUT} />
          <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className={INPUT}>
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
      </div>

      <div className="grid lg:grid-cols-5 gap-5">

        {/* Batches list — 3/5 */}
        <div className="lg:col-span-3 bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 bg-gray-50">
            <p className="text-sm font-semibold text-gray-700">All Batches ({filtered.length})</p>
          </div>
          {filtered.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-3xl mb-2">📚</p>
              <p className="text-sm text-gray-400">No batches found.</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {filtered.map(b => {
                const count = students.filter(s => s.batch_id === b.id).length
                const isFull = b.capacity != null && count >= b.capacity
                return (
                  <div
                    key={b.id}
                    onClick={() => setSelectedBatch(selectedBatch?.id === b.id ? null : b)}
                    className={`px-5 py-4 cursor-pointer hover:bg-gray-50 transition ${
                      selectedBatch?.id === b.id ? 'bg-blue-50 border-l-4 border-blue-600' : 'border-l-4 border-transparent'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-semibold text-gray-900 truncate">{b.name}</p>
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${
                            b.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-400'
                          }`}>
                            {b.is_active ? 'Active' : 'Inactive'}
                          </span>
                          {isFull && (
                            <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-orange-100 text-orange-600 flex-shrink-0">
                              Full
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 mt-1 text-xs text-gray-400 flex-wrap">
                          {b.subject && <span>📚 {b.subject}</span>}
                          {b.academic_year && <span>📅 {b.academic_year}</span>}
                          <span className={`font-medium ${
                            isFull ? 'text-orange-500' : 'text-gray-500'
                          }`}>
                            👥 {count}{b.capacity ? ` / ${b.capacity}` : ''} students
                          </span>
                          {b.start_date && <span>From {new Date(b.start_date).toLocaleDateString('en-IN')}</span>}
                        </div>
                        {b.description && (
                          <p className="text-xs text-gray-400 mt-1 truncate">{b.description}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <button
                          onClick={e => startEdit(b, e)}
                          className="text-xs text-blue-600 hover:underline font-medium"
                        >
                          Edit
                        </button>
                        <button
                          onClick={e => toggleActive(b, e)}
                          className="text-xs text-gray-400 hover:text-gray-600"
                        >
                          {b.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                        <button
                          onClick={e => handleDelete(b, e)}
                          disabled={deleting === b.id}
                          className="text-xs text-red-500 hover:text-red-700 disabled:opacity-50"
                        >
                          {deleting === b.id ? '…' : 'Delete'}
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Student assignment panel — 2/5 */}
        <div className="lg:col-span-2 bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 bg-gray-50">
            <p className="text-sm font-semibold text-gray-700 truncate">
              {selectedBatch ? `👥 ${selectedBatch.name}` : 'Select a batch'}
            </p>
            {selectedBatch && (
              <p className="text-xs text-gray-400 mt-0.5">
                {batchStudents.length} enrolled
                {selectedBatch.capacity ? ` / ${selectedBatch.capacity} cap` : ''}
              </p>
            )}
          </div>

          {!selectedBatch ? (
            <div className="text-center py-12">
              <p className="text-3xl mb-2">👈</p>
              <p className="text-sm text-gray-400">Click any batch to manage its students</p>
            </div>
          ) : (
            <div className="max-h-[520px] overflow-y-auto">
              {/* Enrolled students */}
              {batchStudents.length > 0 ? (
                <div className="divide-y divide-gray-50">
                  {batchStudents.map(s => (
                    <div key={s.id} className="flex items-center justify-between px-4 py-3">
                      <div>
                        <p className="text-sm font-medium text-gray-900">{s.name}</p>
                        {s.student_code && <p className="text-xs text-gray-400">{s.student_code}</p>}
                      </div>
                      <button
                        onClick={() => assignStudent(s.id, null)}
                        disabled={assigning}
                        className="text-xs text-red-500 hover:text-red-700 border border-red-100
                                   px-2 py-1 rounded-lg transition disabled:opacity-50">
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-400 text-center py-6">No students in this batch yet</p>
              )}

              {/* Unassigned students */}
              {unassignedStudents.length > 0 && (
                <>
                  <div className="px-4 py-2 bg-gray-50 border-t border-gray-100">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                      Unassigned ({unassignedStudents.length})
                    </p>
                  </div>
                  {unassignedStudents.map(s => (
                    <div key={s.id} className="flex items-center justify-between px-4 py-3 bg-gray-50/50">
                      <div>
                        <p className="text-sm font-medium text-gray-700">{s.name}</p>
                        {s.student_code && <p className="text-xs text-gray-400">{s.student_code}</p>}
                      </div>
                      <button
                        onClick={() => assignStudent(s.id, selectedBatch.id)}
                        disabled={assigning}
                        className="text-xs text-blue-600 hover:text-blue-800 border border-blue-100
                                   px-2 py-1 rounded-lg transition disabled:opacity-50">
                        + Add
                      </button>
                    </div>
                  ))}
                </>
              )}

              {unassignedStudents.length === 0 && batchStudents.length === 0 && (
                <p className="text-sm text-gray-400 text-center py-6">No students available</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

const INPUT = `w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
  focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white transition`
