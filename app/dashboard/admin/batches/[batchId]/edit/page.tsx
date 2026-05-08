// app/dashboard/admin/batches/[batchId]/edit/page.tsx
// NOTE: This deep-link edit page is kept for direct URL access.
// Most editing is done inline on the batches list page.
'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type Student = {
  id: string
  name: string | null
  student_code: string | null
  batch_id: string | null
}

type BatchForm = {
  name: string
  description: string
  subject: string
  capacity: string
  start_date: string
  end_date: string
  academic_year: string
  is_active: boolean
}

export default function BatchEditPage() {
  const { batchId } = useParams<{ batchId: string }>()
  const router = useRouter()

  const [form, setForm] = useState<BatchForm>({
    name: '', description: '', subject: '', capacity: '',
    start_date: '', end_date: '', academic_year: '', is_active: true,
  })
  const [batchStudents, setBatchStudents] = useState<Student[]>([])
  const [allStudents, setAllStudents] = useState<Student[]>([])
  const [addStudentId, setAddStudentId] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [assigning, setAssigning] = useState(false)
  const [removing, setRemoving] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    const [{ data: batch }, { data: allStu }] = await Promise.all([
      supabase.from('batches').select('*').eq('id', batchId).single(),
      supabase.from('students').select('id, name, student_code, batch_id').order('name'),
    ])

    if (batch) {
      setForm({
        name: batch.name ?? '',
        description: batch.description ?? '',
        subject: batch.subject ?? '',
        capacity: batch.capacity?.toString() ?? '',
        start_date: batch.start_date ?? '',
        end_date: batch.end_date ?? '',
        academic_year: batch.academic_year ?? '',
        is_active: batch.is_active ?? true,
      })
    }

    const all = allStu ?? []
    setBatchStudents(all.filter(s => s.batch_id === batchId))
    setAllStudents(all.filter(s => !s.batch_id)) // unassigned only
    setLoading(false)
  }, [batchId])

  useEffect(() => { load() }, [load])

  function setField(field: keyof BatchForm) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      const value = e.target.type === 'checkbox'
        ? (e.target as HTMLInputElement).checked
        : e.target.value
      setForm(prev => ({ ...prev, [field]: value }))
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name.trim()) { setError('Batch name is required'); return }
    setSaving(true); setError(''); setSuccess('')
    const { error: err } = await supabase.from('batches').update({
      name: form.name.trim(),
      description: form.description || null,
      subject: form.subject || null,
      capacity: form.capacity ? parseInt(form.capacity) : null,
      start_date: form.start_date || null,
      end_date: form.end_date || null,
      academic_year: form.academic_year || null,
      is_active: form.is_active,
    }).eq('id', batchId)
    if (err) setError(err.message)
    else setSuccess('Batch updated successfully.')
    setSaving(false)
  }

  async function handleAddStudent(e: React.FormEvent) {
    e.preventDefault()
    if (!addStudentId) return
    setAssigning(true); setError('')
    // Update student's batch_id directly
    const { error: err } = await supabase
      .from('students')
      .update({ batch_id: batchId })
      .eq('id', addStudentId)
    if (err) setError(err.message)
    else { setAddStudentId(''); await load() }
    setAssigning(false)
  }

  async function handleRemoveStudent(studentId: string, name: string | null) {
    if (!confirm(`Remove ${name ?? 'this student'} from this batch?`)) return
    setRemoving(studentId)
    const { error: err } = await supabase
      .from('students')
      .update({ batch_id: null })
      .eq('id', studentId)
    if (err) setError(err.message)
    else await load()
    setRemoving(null)
  }

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto space-y-4 animate-pulse">
        <div className="h-7 bg-gray-200 rounded w-48" />
        <div className="h-64 bg-gray-200 rounded-xl" />
      </div>
    )
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/dashboard/admin/batches" className="text-sm text-gray-500 hover:text-gray-800">
          ← Batches
        </Link>
        <span className="text-gray-300">/</span>
        <h1 className="text-xl font-bold text-gray-900">Edit Batch</h1>
      </div>

      {error && <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">{error}</div>}
      {success && <div className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-4 py-3">✅ {success}</div>}

      {/* Batch details form */}
      <form onSubmit={handleSave} className="bg-white border border-gray-200 rounded-xl divide-y divide-gray-100">
        <div className="px-6 py-5 space-y-4">
          <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">Batch Details</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Batch Name *" id="bname">
              <input id="bname" type="text" required value={form.name}
                onChange={setField('name')} className={INPUT} disabled={saving} />
            </Field>
            <Field label="Subject / Stream" id="subject">
              <input id="subject" type="text" value={form.subject}
                onChange={setField('subject')} className={INPUT} disabled={saving}
                placeholder="e.g. NEET, JEE, Foundation" />
            </Field>
            <Field label="Academic Year" id="acyr">
              <input id="acyr" type="text" value={form.academic_year}
                onChange={setField('academic_year')} className={INPUT} disabled={saving}
                placeholder="e.g. 2025-26" />
            </Field>
            <Field label="Capacity" id="capacity">
              <input id="capacity" type="number" value={form.capacity}
                onChange={setField('capacity')} className={INPUT} disabled={saving} min={1} />
            </Field>
            <Field label="Status" id="is_active">
              <select id="is_active" value={form.is_active ? 'true' : 'false'}
                onChange={e => setForm(p => ({ ...p, is_active: e.target.value === 'true' }))}
                className={INPUT} disabled={saving}>
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </select>
            </Field>
            <Field label="Start Date" id="start_date">
              <input id="start_date" type="date" value={form.start_date}
                onChange={setField('start_date')} className={INPUT} disabled={saving} />
            </Field>
            <Field label="End Date" id="end_date">
              <input id="end_date" type="date" value={form.end_date}
                onChange={setField('end_date')} className={INPUT} disabled={saving} />
            </Field>
          </div>
          <Field label="Description" id="desc">
            <textarea id="desc" value={form.description} onChange={setField('description')}
              rows={2} className={INPUT + ' resize-none'} disabled={saving} />
          </Field>
        </div>
        <div className="px-6 py-4 bg-gray-50 flex justify-end rounded-b-xl">
          <button type="submit" disabled={saving}
            className="px-5 py-2 bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold rounded-lg transition disabled:opacity-60">
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </form>

      {/* Enrolled students */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="text-sm font-semibold text-gray-900">Students in this Batch</h2>
          <p className="text-xs text-gray-400 mt-0.5">{batchStudents.length} enrolled</p>
        </div>

        {/* Add student */}
        <form onSubmit={handleAddStudent}
          className="flex gap-3 items-end px-6 py-4 border-b border-gray-100 bg-gray-50">
          <div className="flex-1">
            <label className="block text-xs font-medium text-gray-600 mb-1">Add Student to Batch</label>
            <select value={addStudentId} onChange={e => setAddStudentId(e.target.value)}
              className={INPUT} disabled={assigning}>
              <option value="">Select an unassigned student…</option>
              {allStudents.map(s => (
                <option key={s.id} value={s.id}>
                  {s.name}{s.student_code ? ` (${s.student_code})` : ''}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" disabled={assigning || !addStudentId}
            className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold
                       rounded-lg transition disabled:opacity-50 whitespace-nowrap">
            {assigning ? 'Adding…' : '+ Add'}
          </button>
        </form>

        {/* Student list */}
        {batchStudents.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-10">No students in this batch yet</p>
        ) : (
          <div className="divide-y divide-gray-50">
            {batchStudents.map(s => (
              <div key={s.id} className="flex items-center justify-between px-6 py-3 hover:bg-gray-50 transition">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-blue-100 flex items-center justify-center
                                  text-blue-700 text-xs font-semibold">
                    {s.name?.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900">{s.name}</p>
                    {s.student_code && <p className="text-xs text-gray-400">{s.student_code}</p>}
                  </div>
                </div>
                <button
                  onClick={() => handleRemoveStudent(s.id, s.name)}
                  disabled={removing === s.id}
                  className="text-xs text-red-500 hover:underline disabled:opacity-50">
                  {removing === s.id ? '…' : 'Remove'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

const INPUT = `w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
  focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent
  disabled:opacity-50 bg-white transition`

function Field({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      {children}
    </div>
  )
}
