// app/dashboard/admin/batches/page.tsx
'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type Batch = { id: string; name: string; academic_year: string | null; description: string | null; capacity: number | null; is_active: boolean }
type Student = { id: string; name: string; student_code: string | null; batch_id: string | null }

export default function BatchesPage() {
  const [batches, setBatches] = useState<Batch[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [selectedBatch, setSelectedBatch] = useState<Batch | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [assigning, setAssigning] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [form, setForm] = useState({ name: '', academic_year: '', description: '', capacity: '', is_active: true })
  const [editId, setEditId] = useState<string | null>(null)

  async function load() {
    const [{ data: b }, { data: s }] = await Promise.all([
      supabase.from('batches').select('*').order('name'),
      supabase.from('students').select('id, name, student_code, batch_id').eq('is_active', true).order('name'),
    ])
    setBatches(b ?? [])
    setStudents(s ?? [])
  }

  useEffect(() => { load() }, [])

  function startCreate() {
    setEditId(null)
    setForm({ name: '', academic_year: '', description: '', capacity: '', is_active: true })
    setShowForm(true)
    setError('')
  }

  function startEdit(b: Batch) {
    setEditId(b.id)
    setForm({ name: b.name, academic_year: b.academic_year ?? '', description: b.description ?? '', capacity: b.capacity?.toString() ?? '', is_active: b.is_active })
    setShowForm(true)
    setError('')
  }

  async function handleSave() {
    if (!form.name.trim()) { setError('Batch name is required.'); return }
    setSaving(true)
    setError('')
    const payload = {
      name: form.name.trim(),
      academic_year: form.academic_year.trim() || null,
      description: form.description.trim() || null,
      capacity: form.capacity ? parseInt(form.capacity) : null,
      is_active: form.is_active,
    }
    const { error: err } = editId
      ? await supabase.from('batches').update(payload).eq('id', editId)
      : await supabase.from('batches').insert(payload)
    if (err) { setError(err.message); setSaving(false); return }
    setShowForm(false)
    setEditId(null)
    setSuccess(editId ? 'Batch updated.' : 'Batch created.')
    setTimeout(() => setSuccess(''), 3000)
    load()
    setSaving(false)
  }

  async function toggleActive(b: Batch) {
    await supabase.from('batches').update({ is_active: !b.is_active }).eq('id', b.id)
    load()
  }

  async function assignStudent(studentId: string, batchId: string | null) {
    setAssigning(true)
    await fetch('/api/admin/manage-batch-students', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ action: batchId ? 'add' : 'remove', studentId, batchId: batchId ?? undefined }),
    })
    await load()
    setAssigning(false)
  }

  const batchStudents = selectedBatch ? students.filter(s => s.batch_id === selectedBatch.id) : []
  const unassignedStudents = students.filter(s => !s.batch_id)

  return (
    <div className="space-y-5 max-w-5xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Batches</h1>
          <p className="text-sm text-gray-500 mt-0.5">Manage class batches and student assignments</p>
        </div>
        <button onClick={startCreate} className="px-4 py-2 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition">
          + New Batch
        </button>
      </div>

      {error && <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">{error}</div>}
      {success && <div className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-4 py-3">✅ {success}</div>}

      {/* Create/Edit form */}
      {showForm && (
        <div className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">{editId ? 'Edit Batch' : 'New Batch'}</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Batch Name *</label>
              <input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="e.g. JEE 2025 Batch A" className={INPUT} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Academic Year</label>
              <input value={form.academic_year} onChange={e => setForm(p => ({ ...p, academic_year: e.target.value }))} placeholder="e.g. 2025-26" className={INPUT} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Capacity</label>
              <input type="number" value={form.capacity} onChange={e => setForm(p => ({ ...p, capacity: e.target.value }))} placeholder="Max students" className={INPUT} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
              <select value={form.is_active ? 'active' : 'inactive'} onChange={e => setForm(p => ({ ...p, is_active: e.target.value === 'active' }))} className={INPUT}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} rows={2} className={INPUT} />
          </div>
          <div className="flex gap-3 pt-2">
            <button onClick={handleSave} disabled={saving} className="px-5 py-2 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 disabled:opacity-60 transition">
              {saving ? 'Saving…' : editId ? 'Update Batch' : 'Create Batch'}
            </button>
            <button onClick={() => setShowForm(false)} className="px-5 py-2 text-sm text-gray-500 hover:text-gray-700 transition">Cancel</button>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-5">
        {/* Batches list */}
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 bg-gray-50">
            <p className="text-sm font-semibold text-gray-700">All Batches ({batches.length})</p>
          </div>
          {batches.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-3xl mb-2">📚</p>
              <p className="text-sm text-gray-400">No batches yet. Create one above.</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {batches.map(b => {
                const count = students.filter(s => s.batch_id === b.id).length
                return (
                  <div key={b.id}
                    onClick={() => setSelectedBatch(selectedBatch?.id === b.id ? null : b)}
                    className={`flex items-center justify-between px-5 py-4 cursor-pointer hover:bg-gray-50 transition
                      ${selectedBatch?.id === b.id ? 'bg-blue-50 border-l-2 border-blue-600' : ''}`}>
                    <div>
                      <p className="text-sm font-semibold text-gray-900">{b.name}</p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {b.academic_year && <span className="mr-2">{b.academic_year}</span>}
                        {count} student{count !== 1 ? 's' : ''}
                        {b.capacity && <span className="text-gray-300"> / {b.capacity} cap</span>}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${b.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-400'}`}>
                        {b.is_active ? 'Active' : 'Inactive'}
                      </span>
                      <button onClick={e => { e.stopPropagation(); startEdit(b) }} className="text-xs text-blue-600 hover:underline">Edit</button>
                      <button onClick={e => { e.stopPropagation(); toggleActive(b) }} className="text-xs text-gray-400 hover:text-gray-600">
                        {b.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Student assignment panel */}
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 bg-gray-50">
            <p className="text-sm font-semibold text-gray-700">
              {selectedBatch ? `Students in "${selectedBatch.name}"` : 'Select a batch to manage students'}
            </p>
          </div>

          {!selectedBatch ? (
            <div className="text-center py-12">
              <p className="text-3xl mb-2">👈</p>
              <p className="text-sm text-gray-400">Click a batch on the left</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50 max-h-96 overflow-y-auto">
              {/* Students in this batch */}
              {batchStudents.map(s => (
                <div key={s.id} className="flex items-center justify-between px-5 py-3">
                  <div>
                    <p className="text-sm font-medium text-gray-900">{s.name}</p>
                    {s.student_code && <p className="text-xs text-gray-400">{s.student_code}</p>}
                  </div>
                  <button
                    onClick={() => assignStudent(s.id, null)}
                    disabled={assigning}
                    className="text-xs text-red-500 hover:text-red-700 border border-red-200 px-2 py-1 rounded-lg transition disabled:opacity-50">
                    Remove
                  </button>
                </div>
              ))}
              {batchStudents.length === 0 && (
                <p className="text-sm text-gray-400 text-center py-6">No students in this batch yet</p>
              )}
              {/* Unassigned students section */}
              {unassignedStudents.length > 0 && (
                <>
                  <div className="px-5 py-2 bg-gray-50">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Unassigned Students ({unassignedStudents.length})</p>
                  </div>
                  {unassignedStudents.map(s => (
                    <div key={s.id} className="flex items-center justify-between px-5 py-3 bg-gray-50/50">
                      <div>
                        <p className="text-sm font-medium text-gray-700">{s.name}</p>
                        {s.student_code && <p className="text-xs text-gray-400">{s.student_code}</p>}
                      </div>
                      <button
                        onClick={() => assignStudent(s.id, selectedBatch.id)}
                        disabled={assigning}
                        className="text-xs text-blue-600 hover:text-blue-800 border border-blue-200 px-2 py-1 rounded-lg transition disabled:opacity-50">
                        + Add
                      </button>
                    </div>
                  ))}
                </>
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