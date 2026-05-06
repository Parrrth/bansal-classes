// app/dashboard/admin/batches/[batchId]/edit/page.tsx
'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type Student = {
  id: string
  name: string
  email: string
}

type Enrollment = {
  id: string
  student_id: string
  enrolled_at: string
  student: Student
}

type BatchForm = {
  name: string
  description: string
  subject: string
  capacity: string
  start_date: string
  end_date: string
  is_active: boolean
}

export default function BatchEditPage() {
  const { batchId } = useParams<{ batchId: string }>()
  const router = useRouter()

  const [form, setForm] = useState<BatchForm>({
    name: '', description: '', subject: '',
    capacity: '', start_date: '', end_date: '', is_active: true,
  })
  const [enrollments, setEnrollments] = useState<Enrollment[]>([])
  const [allStudents, setAllStudents] = useState<Student[]>([])
  const [addStudentId, setAddStudentId] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [adding, setAdding] = useState(false)
  const [removing, setRemoving] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const load = useCallback(async () => {
    setLoading(true)

    const [{ data: batch }, { data: enrData }, { data: students }] = await Promise.all([
      supabase.from('batches').select('*').eq('id', batchId).single(),
      supabase.from('student_batch_enrollments')
        .select('id, student_id, enrolled_at, users(id, name, email)')
        .eq('batch_id', batchId)
        .order('enrolled_at', { ascending: false }),
      supabase.from('users').select('id, name, email').eq('role', 'student').order('name'),
    ])

    if (batch) {
      setForm({
        name: batch.name ?? '',
        description: batch.description ?? '',
        subject: batch.subject ?? '',
        capacity: batch.capacity?.toString() ?? '',
        start_date: batch.start_date ?? '',
        end_date: batch.end_date ?? '',
        is_active: batch.is_active ?? true,
      })
    }

    setEnrollments((enrData ?? []).map((e: any) => ({
      id: e.id,
      student_id: e.student_id,
      enrolled_at: e.enrolled_at,
      student: e.users,
    })))

    const enrolledIds = new Set((enrData ?? []).map((e: any) => e.student_id))
    setAllStudents((students ?? []).filter(s => !enrolledIds.has(s.id)))
    setLoading(false)
  }, [batchId])

  useEffect(() => { load() }, [load])

  function set(field: keyof BatchForm) {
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

    const { error } = await supabase.from('batches').update({
      name: form.name.trim(),
      description: form.description || null,
      subject: form.subject || null,
      capacity: form.capacity ? parseInt(form.capacity) : null,
      start_date: form.start_date || null,
      end_date: form.end_date || null,
      is_active: form.is_active,
    }).eq('id', batchId)

    if (error) setError(error.message)
    else setSuccess('Batch updated successfully.')
    setSaving(false)
  }

  async function handleAddStudent(e: React.FormEvent) {
    e.preventDefault()
    if (!addStudentId) return
    setAdding(true); setError('')

    const { error } = await supabase.from('student_batch_enrollments').insert({
      batch_id: batchId,
      student_id: addStudentId,
      enrolled_at: new Date().toISOString(),
    })

    if (error) setError(error.message)
    else { setAddStudentId(''); await load() }
    setAdding(false)
  }

  async function handleRemoveStudent(enrollmentId: string, name: string) {
    if (!confirm(`Remove ${name} from this batch?`)) return
    setRemoving(enrollmentId)

    const { error } = await supabase
      .from('student_batch_enrollments')
      .delete()
      .eq('id', enrollmentId)

    if (error) setError(error.message)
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

      {/* Header */}
      <div className="flex items-center gap-3">
        <Link href="/dashboard/admin/batches"
              className="text-sm text-gray-500 hover:text-gray-800">
          ← Batches
        </Link>
        <span className="text-gray-300">/</span>
        <h1 className="text-xl font-bold text-gray-900">Edit Batch</h1>
      </div>

      {error && (
        <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
          {error}
        </div>
      )}
      {success && (
        <div className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-4 py-3">
          ✅ {success}
        </div>
      )}

      {/* Batch details form */}
      <form onSubmit={handleSave}
            className="bg-white border border-gray-200 rounded-xl divide-y divide-gray-100">
        <div className="px-6 py-5 space-y-4">
          <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
            Batch Details
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Batch Name *" id="bname">
              <input id="bname" type="text" required value={form.name}
                     onChange={set('name')} className={INPUT} disabled={saving} />
            </Field>
            <Field label="Subject / Stream" id="subject">
              <input id="subject" type="text" value={form.subject}
                     onChange={set('subject')} className={INPUT} disabled={saving} />
            </Field>
            <Field label="Capacity" id="capacity">
              <input id="capacity" type="number" value={form.capacity}
                     onChange={set('capacity')} className={INPUT} disabled={saving} min={1} />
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
                     onChange={set('start_date')} className={INPUT} disabled={saving} />
            </Field>
            <Field label="End Date" id="end_date">
              <input id="end_date" type="date" value={form.end_date}
                     onChange={set('end_date')} className={INPUT} disabled={saving} />
            </Field>
          </div>
          <Field label="Description" id="desc">
            <textarea id="desc" value={form.description} onChange={set('description')}
                      rows={2} className={INPUT + ' resize-none'} disabled={saving} />
          </Field>
        </div>
        <div className="px-6 py-4 bg-gray-50 flex justify-end rounded-b-xl">
          <button type="submit" disabled={saving}
                  className="px-5 py-2 bg-blue-700 hover:bg-blue-800 text-white
                             text-sm font-semibold rounded-lg transition disabled:opacity-60">
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </form>

      {/* Enrolled students */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-gray-900">Enrolled Students</h2>
            <p className="text-xs text-gray-400 mt-0.5">{enrollments.length} students</p>
          </div>
        </div>

        {/* Add student */}
        <form onSubmit={handleAddStudent}
              className="flex gap-3 items-end px-6 py-4 border-b border-gray-100 bg-gray-50">
          <div className="flex-1">
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Add Student to Batch
            </label>
            <select value={addStudentId}
                    onChange={e => setAddStudentId(e.target.value)}
                    className={INPUT} disabled={adding}>
              <option value="">Select a student…</option>
              {allStudents.map(s => (
                <option key={s.id} value={s.id}>{s.name} — {s.email}</option>
              ))}
            </select>
          </div>
          <button type="submit" disabled={adding || !addStudentId}
                  className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white
                             text-sm font-semibold rounded-lg transition
                             disabled:opacity-50 whitespace-nowrap">
            {adding ? 'Adding…' : '+ Enrol'}
          </button>
        </form>

        {/* Enrollment list */}
        {enrollments.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-10">
            No students enrolled yet
          </p>
        ) : (
          <div className="divide-y divide-gray-50">
            {enrollments.map(e => (
              <div key={e.id}
                   className="flex items-center justify-between px-6 py-3
                              hover:bg-gray-50 transition">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-blue-100 flex items-center justify-center
                                  text-blue-700 text-xs font-semibold flex-shrink-0">
                    {e.student?.name?.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900">{e.student?.name}</p>
                    <p className="text-xs text-gray-400">{e.student?.email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-xs text-gray-400 hidden sm:block">
                    Enrolled {new Date(e.enrolled_at).toLocaleDateString('en-IN')}
                  </span>
                  <button
                    onClick={() => handleRemoveStudent(e.id, e.student?.name)}
                    disabled={removing === e.id}
                    className="text-xs text-red-500 hover:underline disabled:opacity-50"
                  >
                    {removing === e.id ? '…' : 'Remove'}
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

const INPUT = `w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
  focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent
  disabled:opacity-50 bg-white transition`

function Field({ label, id, children }: {
  label: string; id: string; children: React.ReactNode
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-1">
        {label}
      </label>
      {children}
    </div>
  )
}