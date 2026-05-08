// app/dashboard/admin/students/[studentId]/edit/page.tsx
'use client'

import { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type Batch = { id: string; name: string; academic_year: string | null }

const STREAMS = ['PCM', 'PCB', 'PCMB', 'Commerce', 'Arts', 'Foundation', 'Other']
const CLASSES: { label: string; value: string }[] = [
  { label: '6', value: '6' },
  { label: '7', value: '7' },
  { label: '8', value: '8' },
  { label: '9', value: '9' },
  { label: '10', value: '10' },
  { label: '11', value: '11' },
  { label: '12', value: '12' },
  { label: 'Dropper', value: '13' },
]

export default function EditStudentPage() {
  const router = useRouter()
  const params = useParams()
  const studentId = params?.studentId as string

  const [batches, setBatches] = useState<Batch[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notFound, setNotFound] = useState(false)

  const [form, setForm] = useState({
    name: '',
    student_code: '',
    dob: '',
    gender: '',
    phone: '',
    parent_phone_whatsapp: '',
    address: '',
    class_level: '',
    stream: '',
    batch_id: '',
    login_email: '',
    is_login_enabled: true,
    must_change_password: false,
    account_status: 'ACTIVE',
  })

  useEffect(() => {
    if (!studentId) return

    async function load() {
      const [{ data: batchData }, { data: student, error: sErr }] = await Promise.all([
        supabase.from('batches').select('id, name, academic_year').order('name'),
        supabase.from('students').select('*').eq('id', studentId).single(),
      ])

      setBatches(batchData ?? [])

      if (sErr || !student) {
        setNotFound(true)
        setLoading(false)
        return
      }

      setForm({
        name: student.name ?? '',
        student_code: student.student_code ?? '',
        dob: student.dob ?? '',
        gender: student.gender ?? '',
        phone: student.phone ?? '',
        parent_phone_whatsapp: student.parent_phone_whatsapp ?? '',
        address: student.address ?? '',
        class_level: student.class_level != null ? String(student.class_level) : '',
        stream: student.stream ?? '',
        batch_id: student.batch_id ?? '',
        login_email: student.login_email ?? '',
        is_login_enabled: student.is_login_enabled ?? true,
        must_change_password: student.must_change_password ?? false,
        account_status: student.account_status ?? 'ACTIVE',
      })

      setLoading(false)
    }

    load()
  }, [studentId])

  function set(field: string, value: any) {
    setForm(prev => ({ ...prev, [field]: value }))
    setError('')
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    if (!form.name.trim()) {
      setError('Student name is required.')
      return
    }

    if (!form.class_level) {
      setError('Class is required.')
      return
    }

    const classLevelInt = parseInt(form.class_level, 10)
    if (Number.isNaN(classLevelInt)) {
      setError('Class must be a numeric value.')
      return
    }

    setSaving(true)
    setError('')

    const { error: updateErr } = await supabase
      .from('students')
      .update({
        name: form.name.trim(),
        student_code: form.student_code.trim() || null,
        dob: form.dob || null,
        gender: form.gender || null,
        phone: form.phone.trim() || null,
        parent_phone_whatsapp: form.parent_phone_whatsapp.trim() || null,
        address: form.address.trim() || null,
        class_level: classLevelInt,
        stream: form.stream || null,
        batch_id: form.batch_id || null,
        login_email: form.login_email.trim().toLowerCase() || null,
        is_login_enabled: form.is_login_enabled,
        must_change_password: form.must_change_password,
        account_status: form.account_status,
      })
      .eq('id', studentId)

    if (updateErr) {
      setError(updateErr.message)
      setSaving(false)
      return
    }

    router.push('/dashboard/admin/students')
    router.refresh()
  }

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto space-y-4 animate-pulse">
        <div className="h-7 bg-gray-200 rounded w-48" />
        <div className="h-96 bg-gray-100 rounded-xl" />
      </div>
    )
  }

  if (notFound) {
    return (
      <div className="max-w-2xl mx-auto text-center py-20">
        <p className="text-4xl mb-4">🔍</p>
        <p className="text-gray-700 font-medium">Student not found</p>
        <Link
          href="/dashboard/admin/students"
          className="mt-4 inline-block text-sm text-blue-600 hover:underline"
        >
          ← Back to Students
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/dashboard/admin/students"
          className="text-sm text-gray-500 hover:text-gray-700"
        >
          ← Students
        </Link>
        <span className="text-gray-300">/</span>
        <h1 className="text-xl font-bold text-gray-900">Edit Student</h1>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="p-6 space-y-5">
            <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
              Personal Information
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Full Name *">
                <input
                  type="text"
                  value={form.name}
                  onChange={e => set('name', e.target.value)}
                  placeholder="e.g. Rahul Sharma"
                  className={inputCls}
                  required
                />
              </Field>

              <Field label="Student Code">
                <input
                  type="text"
                  value={form.student_code}
                  onChange={e => set('student_code', e.target.value)}
                  placeholder="e.g. BS2024001"
                  className={inputCls}
                />
              </Field>

              <Field label="Date of Birth">
                <input
                  type="date"
                  value={form.dob}
                  onChange={e => set('dob', e.target.value)}
                  className={inputCls}
                />
              </Field>

              <Field label="Gender">
                <select
                  value={form.gender}
                  onChange={e => set('gender', e.target.value)}
                  className={inputCls}
                >
                  <option value="">Select</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </Field>

              <Field label="Student Phone">
                <input
                  type="tel"
                  value={form.phone}
                  onChange={e => set('phone', e.target.value)}
                  placeholder="10-digit mobile"
                  className={inputCls}
                />
              </Field>

              <Field label="Parent WhatsApp">
                <input
                  type="tel"
                  value={form.parent_phone_whatsapp}
                  onChange={e => set('parent_phone_whatsapp', e.target.value)}
                  placeholder="10-digit mobile"
                  className={inputCls}
                />
              </Field>
            </div>

            <Field label="Address">
              <textarea
                value={form.address}
                onChange={e => set('address', e.target.value)}
                rows={2}
                placeholder="Full address"
                className={inputCls}
              />
            </Field>
          </div>

          <div className="border-t border-gray-100" />

          <div className="p-6 space-y-4">
            <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
              Academic Details
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Field label="Class *">
                <select
                  value={form.class_level}
                  onChange={e => set('class_level', e.target.value)}
                  className={inputCls}
                  required
                >
                  <option value="">Select class</option>
                  {CLASSES.map(c => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Stream">
                <select
                  value={form.stream}
                  onChange={e => set('stream', e.target.value)}
                  className={inputCls}
                >
                  <option value="">Select</option>
                  {STREAMS.map(s => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Batch">
                <select
                  value={form.batch_id}
                  onChange={e => set('batch_id', e.target.value)}
                  className={inputCls}
                >
                  <option value="">No batch</option>
                  {batches.map(b => (
                    <option key={b.id} value={b.id}>
                      {b.name}{b.academic_year ? ` (${b.academic_year})` : ''}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </div>

          <div className="border-t border-gray-100" />

          <div className="p-6 space-y-4">
            <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
              Login & Access
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Login Email">
                <input
                  type="email"
                  value={form.login_email}
                  onChange={e => set('login_email', e.target.value)}
                  placeholder="student@example.com"
                  className={inputCls}
                />
              </Field>

              <Field label="Account Status">
                <select
                  value={form.account_status}
                  onChange={e => set('account_status', e.target.value)}
                  className={inputCls}
                >
                  <option value="ACTIVE">Active</option>
                  <option value="SUSPENDED">Suspended</option>
                  <option value="LEFT">Left</option>
                </select>
              </Field>
            </div>

            <div className="flex flex-wrap gap-5">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_login_enabled}
                  onChange={e => set('is_login_enabled', e.target.checked)}
                />
                Login enabled
              </label>

              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.must_change_password}
                  onChange={e => set('must_change_password', e.target.checked)}
                />
                Force password change on next login
              </label>
            </div>

            <p className="text-xs text-gray-400">
              To reset the password or create/link an auth account, use{' '}
              <Link
                href="/dashboard/admin/student-accounts"
                className="text-blue-600 hover:underline"
              >
                Student Accounts
              </Link>.
            </p>
          </div>

          {error && (
            <div className="mx-6 mb-4 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-between px-6 py-4 bg-gray-50 border-t border-gray-200">
            <Link
              href="/dashboard/admin/students"
              className="text-sm text-gray-500 hover:text-gray-700"
            >
              Cancel
            </Link>

            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {saving ? (
                <>
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                  </svg>
                  Saving…
                </>
              ) : 'Save Changes'}
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}

const inputCls = `w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
                  focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent
                  transition bg-white`

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      {children}
    </div>
  )
}
