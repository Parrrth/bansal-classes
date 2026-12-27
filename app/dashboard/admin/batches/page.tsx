// app/dashboard/admin/batches/page.tsx
'use client'

import { useEffect, useState, useMemo, useCallback, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

const supabase = createClient()

type Batch = {
  id: string
  name: string
  academic_year: string | null
  description: string | null
  capacity: number | null
  is_active: boolean
  created_at: string
  // Admission fields — DB column is 'admissions_open' (with s)
  admissions_open: boolean
  admission_start_date: string | null
  admission_end_date: string | null
  allow_waitlist: boolean
  admission_notes: string | null
}

type Student = {
  id: string
  name: string
  student_code: string | null
  batch_id: string | null
}

type FormState = {
  name: string
  academic_year: string
  description: string
  capacity: string
  is_active: boolean
  // Admission
  admissions_open: boolean
  admission_start_date: string
  admission_end_date: string
  allow_waitlist: boolean
  admission_notes: string
}

const EMPTY_FORM: FormState = {
  name: '',
  academic_year: '',
  description: '',
  capacity: '',
  is_active: true,
  admissions_open: false,
  admission_start_date: '',
  admission_end_date: '',
  allow_waitlist: false,
  admission_notes: '',
}

const INPUT = `w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
  focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white transition`

export default function BatchesPage() {
  const { config } = useGlobalConfig()
  const [batches, setBatches] = useState<Batch[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedBatch, setSelectedBatch] = useState<Batch | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [assigning, setAssigning] = useState<string | null>(null)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [editId, setEditId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState('')

  // Refs so async handleSave always reads latest values — fixes stale closure
  const editIdRef = useRef<string | null>(null)
  const formRef = useRef<FormState>(EMPTY_FORM)

  // Keep refs in sync with state
  useEffect(() => { editIdRef.current = editId }, [editId])
  useEffect(() => { formRef.current = form }, [form])

  const showMsg = useCallback((type: 'success' | 'error', text: string) => {
    setMessage({ type, text })
    setTimeout(() => setMessage(null), 4000)
  }, [])

  const load = useCallback(async () => {
    const [{ data: b, error: be }, { data: s, error: se }] = await Promise.all([
      supabase
        .from('batches')
        .select('id, name, academic_year, description, capacity, is_active, created_at, admissions_open, admission_start_date, admission_end_date, allow_waitlist, admission_notes')
        .order('name'),
      supabase
        .from('students')
        .select('id, name, student_code, batch_id')
        .order('name'),
    ])
    if (be) { showMsg('error', 'Failed to load batches: ' + be.message); return }
    if (se) { showMsg('error', 'Failed to load students: ' + se.message); return }
    setBatches(b ?? [])
    setStudents(s ?? [])
  }, [showMsg])

  useEffect(() => {
    load().finally(() => setLoading(false))
  }, [load])

  function startCreate() {
    if (saving) return
    setEditId(null)
    editIdRef.current = null
    setForm(EMPTY_FORM)
    formRef.current = EMPTY_FORM
    setShowForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function startEdit(b: Batch, e: React.MouseEvent) {
    e.stopPropagation()
    if (saving) return
    const f: FormState = {
      name: b.name,
      academic_year: b.academic_year ?? '',
      description: b.description ?? '',
      capacity: b.capacity?.toString() ?? '',
      is_active: b.is_active,
      admissions_open: b.admissions_open ?? false,
      admission_start_date: b.admission_start_date ?? '',
      admission_end_date: b.admission_end_date ?? '',
      allow_waitlist: b.allow_waitlist ?? false,
      admission_notes: b.admission_notes ?? '',
    }
    setEditId(b.id)
    editIdRef.current = b.id
    setForm(f)
    formRef.current = f
    setShowForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function cancelForm() {
    if (saving) return
    setShowForm(false)
    setEditId(null)
    editIdRef.current = null
  }

  const setF = <K extends keyof FormState>(key: K, val: FormState[K]) => {
    setForm(p => { const n = { ...p, [key]: val }; formRef.current = n; return n })
  }

  async function handleSave() {
    const currentEditId = editIdRef.current
    const currentForm = formRef.current

    if (!currentForm.name.trim()) {
      showMsg('error', 'Batch name is required.')
      return
    }

    setSaving(true)

    const payload = {
      name: currentForm.name.trim(),
      academic_year: currentForm.academic_year.trim() || null,
      description: currentForm.description.trim() || null,
      capacity: currentForm.capacity ? parseInt(currentForm.capacity) : null,
      is_active: currentForm.is_active,
      admissions_open: currentForm.admissions_open,
      admission_start_date: currentForm.admission_start_date || null,
      admission_end_date: currentForm.admission_end_date || null,
      allow_waitlist: currentForm.allow_waitlist,
      admission_notes: currentForm.admission_notes.trim() || null,
    }

    let error
    if (currentEditId) {
      ;({ error } = await supabase.from('batches').update(payload).eq('id', currentEditId))
    } else {
      ;({ error } = await supabase.from('batches').insert({ ...payload, tenant_id: config?.id }))
    }

    if (error) {
      showMsg('error', error.message)
      setSaving(false)
      return
    }

    setShowForm(false)
    setEditId(null)
    editIdRef.current = null
    showMsg('success', currentEditId ? 'Batch updated.' : 'Batch created.')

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
    setDeleting(null)
    if (error) { showMsg('error', error.message); return }
    showMsg('success', `"${b.name}" deleted.`)
    if (selectedBatch?.id === b.id) setSelectedBatch(null)
    await load()
  }

  async function toggleActive(b: Batch, e: React.MouseEvent) {
    e.stopPropagation()
    setTogglingId(b.id)
    const { error } = await supabase
      .from('batches')
      .update({ is_active: !b.is_active })
      .eq('id', b.id)
    setTogglingId(null)
    if (error) { showMsg('error', error.message); return }
    setBatches(prev => prev.map(x => x.id === b.id ? { ...x, is_active: !x.is_active } : x))
    if (selectedBatch?.id === b.id)
      setSelectedBatch(prev => prev ? { ...prev, is_active: !prev.is_active } : null)
  }

  async function assignStudent(studentId: string, batchId: string | null) {
    setAssigning(studentId)
    const { error } = await supabase
      .from('students')
      .update({ batch_id: batchId })
      .eq('id', studentId)
    setAssigning(null)
    if (error) { showMsg('error', error.message); return }
    setStudents(prev => prev.map(s => s.id === studentId ? { ...s, batch_id: batchId } : s))
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return batches.filter(b => {
      const matchSearch = !q ||
        [b.name, b.academic_year, b.description].some(v => v?.toLowerCase().includes(q))
      const matchStatus =
        !filterStatus ||
        (filterStatus === 'active' && b.is_active) ||
        (filterStatus === 'inactive' && !b.is_active)
      return matchSearch && matchStatus
    })
  }, [batches, search, filterStatus])

  const batchStudents = useMemo(
    () => selectedBatch ? students.filter(s => s.batch_id === selectedBatch.id) : [],
    [students, selectedBatch]
  )

  const unassignedStudents = useMemo(
    () => students.filter(s => !s.batch_id),
    [students]
  )

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-gray-500">Loading batches…</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5 max-w-6xl mx-auto">

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Batches</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {batches.length} batch{batches.length !== 1 ? 'es' : ''}
            {' · '}{batches.filter(b => b.is_active).length} active
          </p>
        </div>
        <button
          onClick={startCreate}
          disabled={saving}
          className="px-4 py-2 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 disabled:opacity-50 transition"
        >
          + New Batch
        </button>
      </div>

      {/* Message banner */}
      {message && (
        <div className={`px-4 py-3 rounded-lg text-sm border ${
          message.type === 'success'
            ? 'bg-green-50 text-green-700 border-green-100'
            : 'bg-red-50 text-red-700 border-red-100'
        }`}>
          {message.text}
        </div>
      )}

      {/* Create / Edit form */}
      {showForm && (
        <div className="bg-white border border-gray-200 rounded-xl p-6 space-y-5">
          <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
            {editId ? 'Edit Batch' : 'New Batch'}
          </h2>

          {/* ── Basic Info ── */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Batch Name *</label>
              <input
                value={form.name}
                onChange={e => setF('name', e.target.value)}
                placeholder="e.g. 11th NEET Batch A"
                className={INPUT}
                disabled={saving}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Academic Year</label>
              <input
                value={form.academic_year}
                onChange={e => setF('academic_year', e.target.value)}
                placeholder="e.g. 2025-26"
                className={INPUT}
                disabled={saving}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Capacity</label>
              <input
                type="number"
                value={form.capacity}
                onChange={e => setF('capacity', e.target.value)}
                placeholder="Max students"
                className={INPUT}
                min={1}
                disabled={saving}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
              <select
                value={form.is_active ? 'active' : 'inactive'}
                onChange={e => setF('is_active', e.target.value === 'active')}
                className={INPUT}
                disabled={saving}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea
              value={form.description}
              onChange={e => setF('description', e.target.value)}
              rows={2}
              className={INPUT + ' resize-none'}
              placeholder="Optional notes about this batch"
              disabled={saving}
            />
          </div>

          {/* ── Admission Controls ── */}
          <div className="border-t border-gray-100 pt-4 space-y-4">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Admission Controls</p>

            {/* Admission open toggle */}
            <div className={`rounded-xl border-2 p-4 flex items-center justify-between transition-colors ${
              form.admissions_open ? 'border-emerald-400 bg-emerald-50' : 'border-gray-200 bg-gray-50'
            }`}>
              <div>
                <p className={`text-sm font-semibold ${
                  form.admissions_open ? 'text-emerald-800' : 'text-gray-700'
                }`}>
                  {form.admissions_open ? '🟢 Admissions Open for this Batch' : '🔴 Admissions Closed for this Batch'}
                </p>
                <p className="text-xs text-gray-500 mt-0.5">
                  Students can see this batch on the enquiry form when open.
                </p>
              </div>
              <label className="flex items-center cursor-pointer">
                <div
                  onClick={() => !saving && setF('admissions_open', !form.admissions_open)}
                  className={`relative w-11 h-6 rounded-full transition-colors ${
                    form.admissions_open ? 'bg-emerald-500' : 'bg-gray-300'
                  }`}
                >
                  <div className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
                    form.admissions_open ? 'translate-x-5' : 'translate-x-0'
                  }`} />
                </div>
              </label>
            </div>

            {form.admissions_open && (
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Admission Start Date</label>
                  <input
                    type="date"
                    value={form.admission_start_date}
                    onChange={e => setF('admission_start_date', e.target.value)}
                    className={INPUT}
                    disabled={saving}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Admission End / Deadline</label>
                  <input
                    type="date"
                    value={form.admission_end_date}
                    onChange={e => setF('admission_end_date', e.target.value)}
                    className={INPUT}
                    disabled={saving}
                  />
                  {form.admission_end_date && new Date() > new Date(form.admission_end_date + 'T23:59:59') && (
                    <p className="text-xs text-amber-600 mt-1">⏰ Deadline already passed</p>
                  )}
                </div>
              </div>
            )}

            {/* Allow waitlist */}
            <label className="flex items-center gap-3 cursor-pointer select-none">
              <div
                onClick={() => !saving && setF('allow_waitlist', !form.allow_waitlist)}
                className={`relative w-10 h-5 rounded-full transition-colors ${
                  form.allow_waitlist ? 'bg-blue-600' : 'bg-gray-300'
                }`}
              >
                <div className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${
                  form.allow_waitlist ? 'translate-x-5' : 'translate-x-0'
                }`} />
              </div>
              <span className="text-sm text-gray-700">
                Allow waitlist <span className="text-xs text-gray-400">(accept enquiries even when batch is full)</span>
              </span>
            </label>

            {/* Admission notes */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Admission Notes</label>
              <textarea
                value={form.admission_notes}
                onChange={e => setF('admission_notes', e.target.value)}
                rows={2}
                className={INPUT + ' resize-none'}
                placeholder="e.g. Only 3 seats left! Contact office to confirm."
                disabled={saving}
              />
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-5 py-2 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 disabled:opacity-60 transition"
            >
              {saving ? (
                <span className="flex items-center gap-2">
                  <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Saving…
                </span>
              ) : editId ? 'Update Batch' : 'Create Batch'}
            </button>
            <button
              onClick={cancelForm}
              disabled={saving}
              className="px-5 py-2 text-sm text-gray-500 hover:text-gray-700 disabled:opacity-50 transition"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Search & filter */}
      <div className="bg-white border border-gray-200 rounded-xl p-4">
        <div className="grid sm:grid-cols-2 gap-3">
          <input
            type="text"
            placeholder="Search by name, year, description…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className={INPUT}
          />
          <select
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value)}
            className={INPUT}
          >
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
            <p className="text-sm font-semibold text-gray-700">
              All Batches ({filtered.length})
            </p>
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
                const isSelected = selectedBatch?.id === b.id
                const isEditing = editId === b.id && showForm
                return (
                  <div
                    key={b.id}
                    onClick={() => !saving && setSelectedBatch(isSelected ? null : b)}
                    className={`px-5 py-4 transition border-l-4 ${
                      saving ? 'cursor-not-allowed opacity-70' : 'cursor-pointer hover:bg-gray-50'
                    } ${
                      isSelected ? 'bg-blue-50 border-blue-600' : 'border-transparent'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-semibold text-gray-900 truncate">{b.name}</p>
                          {isEditing && (
                            <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-blue-100 text-blue-700 flex-shrink-0">
                              Editing
                            </span>
                          )}
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${
                            b.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-400'
                          }`}>
                            {b.is_active ? 'Active' : 'Inactive'}
                          </span>
                          {b.admissions_open && (
                            <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-emerald-100 text-emerald-700 flex-shrink-0">
                              Admissions Open
                            </span>
                          )}
                          {isFull && (
                            <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-orange-100 text-orange-600 flex-shrink-0">
                              {b.allow_waitlist ? 'Full (Waitlist)' : 'Full'}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 mt-1 text-xs text-gray-400 flex-wrap">
                          {b.academic_year && <span>📅 {b.academic_year}</span>}
                          <span className={isFull ? 'text-orange-500 font-medium' : 'text-gray-500'}>
                            👥 {count}{b.capacity ? ` / ${b.capacity}` : ''} students
                          </span>
                          {b.admission_end_date && (
                            <span className="text-gray-400">Deadline: {new Date(b.admission_end_date).toLocaleDateString('en-IN')}</span>
                          )}
                        </div>
                        {b.description && (
                          <p className="text-xs text-gray-400 mt-1 truncate">{b.description}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                        <button
                          onClick={e => startEdit(b, e)}
                          disabled={saving}
                          className="text-xs text-blue-600 hover:underline font-medium disabled:opacity-40 disabled:no-underline"
                        >
                          Edit
                        </button>
                        <button
                          onClick={e => toggleActive(b, e)}
                          disabled={togglingId === b.id || saving}
                          className="text-xs text-gray-400 hover:text-gray-700 disabled:opacity-40"
                        >
                          {togglingId === b.id ? '…' : b.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                        <button
                          onClick={e => handleDelete(b, e)}
                          disabled={deleting === b.id || saving}
                          className="text-xs text-red-500 hover:text-red-700 disabled:opacity-40"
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
              <p className="text-sm text-gray-400">Click any batch to manage students</p>
            </div>
          ) : (
            <div className="max-h-[520px] overflow-y-auto divide-y divide-gray-50">
              {batchStudents.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-6">No students in this batch yet</p>
              ) : (
                batchStudents.map(s => (
                  <div key={s.id} className="flex items-center justify-between px-4 py-3">
                    <div>
                      <p className="text-sm font-medium text-gray-900">{s.name}</p>
                      {s.student_code && <p className="text-xs text-gray-400">{s.student_code}</p>}
                    </div>
                    <button
                      onClick={() => assignStudent(s.id, null)}
                      disabled={assigning === s.id}
                      className="text-xs text-red-500 hover:text-red-700 border border-red-100 px-2 py-1 rounded-lg transition disabled:opacity-50"
                    >
                      {assigning === s.id ? '…' : 'Remove'}
                    </button>
                  </div>
                ))
              )}

              {unassignedStudents.length > 0 && (
                <>
                  <div className="px-4 py-2 bg-gray-50">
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
                        disabled={assigning === s.id}
                        className="text-xs text-blue-600 hover:text-blue-800 border border-blue-100 px-2 py-1 rounded-lg transition disabled:opacity-50"
                      >
                        {assigning === s.id ? '…' : '+ Add'}
                      </button>
                    </div>
                  ))}
                </>
              )}

              {unassignedStudents.length === 0 && batchStudents.length > 0 && (
                <p className="text-sm text-gray-400 text-center py-4">All students are assigned</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
