// app/dashboard/admin/subjects/page.tsx
'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type Subject = { id: string; name: string; code: string | null; created_at: string }

const EMPTY_FORM = { name: '', code: '' }

export default function SubjectsPage() {
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [form, setForm]         = useState(EMPTY_FORM)
  const [editId, setEditId]     = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving]     = useState(false)
  const [error, setError]       = useState('')
  const [success, setSuccess]   = useState('')
  const [search, setSearch]     = useState('')

  async function load() {
    const { data } = await supabase.from('subjects').select('*').order('name')
    setSubjects(data ?? [])
  }
  useEffect(() => { load() }, [])

  function startCreate() {
    setEditId(null); setForm(EMPTY_FORM); setShowForm(true); setError('')
  }

  function startEdit(s: Subject) {
    setEditId(s.id); setForm({ name: s.name, code: s.code ?? '' }); setShowForm(true); setError('')
  }

  async function handleSave() {
    if (!form.name.trim()) { setError('Subject name is required.'); return }
    setSaving(true); setError('')
    const res = await fetch('/api/admin/manage-subjects', {
      method: 'POST', credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        editId
          ? { action: 'update', subjectId: editId, subject: form }
          : { action: 'create', subject: form }
      ),
    })
    const r = await res.json()
    if (!res.ok) { setError(r.error); setSaving(false); return }
    setShowForm(false); setEditId(null); setForm(EMPTY_FORM)
    setSuccess(editId ? 'Subject updated.' : 'Subject added.')
    setTimeout(() => setSuccess(''), 3000)
    load(); setSaving(false)
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`Delete "${name}"? This will affect exams that use it.`)) return
    const res = await fetch('/api/admin/manage-subjects', {
      method: 'POST', credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete', subjectId: id }),
    })
    const r = await res.json()
    if (!res.ok) { setError(r.error); return }
    setSuccess('Subject deleted.')
    setTimeout(() => setSuccess(''), 3000)
    load()
  }

  const filtered = subjects.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    (s.code ?? '').toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="space-y-5 max-w-2xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Subjects</h1>
          <p className="text-sm text-gray-500 mt-0.5">Manage subjects used in exams and timetables</p>
        </div>
        <button onClick={startCreate}
          className="px-4 py-2 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition">
          + Add Subject
        </button>
      </div>

      {error && <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">{error}</div>}
      {success && <div className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-4 py-3">✅ {success}</div>}

      {showForm && (
        <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
            {editId ? 'Edit Subject' : 'New Subject'}
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Subject Name *</label>
              <input type="text" value={form.name}
                onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Physics" className={INPUT} autoFocus />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Short Code <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <input type="text" value={form.code}
                onChange={e => setForm(p => ({ ...p, code: e.target.value }))}
                placeholder="e.g. PHY" maxLength={10} className={INPUT} />
            </div>
          </div>
          <div className="flex gap-3">
            <button onClick={handleSave} disabled={saving}
              className="px-5 py-2 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 disabled:opacity-60 transition">
              {saving ? 'Saving…' : editId ? 'Update' : 'Add Subject'}
            </button>
            <button onClick={() => setShowForm(false)} className="px-4 py-2 text-sm text-gray-500 hover:text-gray-700">
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Search */}
      <div>
        <input type="text" value={search} onChange={e => setSearch(e.target.value)}
          placeholder="Search subjects…" className={INPUT} />
      </div>

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3 bg-gray-50 border-b border-gray-100 grid grid-cols-12 text-xs font-semibold text-gray-500 uppercase tracking-wide">
          <span className="col-span-1">#</span>
          <span className="col-span-6">Name</span>
          <span className="col-span-3">Code</span>
          <span className="col-span-2 text-right">Actions</span>
        </div>

        {filtered.length === 0 ? (
          <div className="text-center py-14">
            <p className="text-3xl mb-2">📚</p>
            <p className="text-sm text-gray-400">
              {search ? 'No subjects match your search.' : 'No subjects yet. Add one above.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {filtered.map((s, i) => (
              <div key={s.id} className="grid grid-cols-12 items-center px-5 py-3 hover:bg-gray-50 transition">
                <span className="col-span-1 text-xs text-gray-400 tabular-nums">{i + 1}</span>
                <p className="col-span-6 text-sm font-medium text-gray-900">{s.name}</p>
                <span className="col-span-3">
                  {s.code
                    ? <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded font-mono">{s.code}</span>
                    : <span className="text-xs text-gray-300">—</span>
                  }
                </span>
                <div className="col-span-2 flex justify-end gap-2">
                  <button onClick={() => startEdit(s)}
                    className="text-xs text-blue-600 hover:text-blue-800 font-medium">Edit</button>
                  <button onClick={() => handleDelete(s.id, s.name)}
                    className="text-xs text-red-400 hover:text-red-600">Delete</button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="px-5 py-3 bg-gray-50 border-t border-gray-100">
          <p className="text-xs text-gray-400">{filtered.length} subject{filtered.length !== 1 ? 's' : ''}</p>
        </div>
      </div>
    </div>
  )
}

const INPUT = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white transition'