// app/dashboard/admin/students/[studentId]/edit/page.tsx
'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { statusChange } from '@/lib/studentStatus'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type Batch = { id: string; name: string; academic_year: string | null }

const STREAMS = ['PCM', 'PCB', 'PCMB', 'Commerce', 'Arts', 'Foundation', 'NEET', 'JEE', 'Other']
const CLASSES: { label: string; value: string }[] = [
  { label: '6', value: '6' }, { label: '7', value: '7' }, { label: '8', value: '8' },
  { label: '9', value: '9' }, { label: '10', value: '10' }, { label: '11', value: '11' },
  { label: '12', value: '12' }, { label: 'Dropper', value: '13' },
]

const inputCls = `w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
  focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent
  transition bg-white`

function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      {children}
      {hint && <p className="text-xs text-gray-400 mt-1">{hint}</p>}
    </div>
  )
}

type SectionProps = { title: string; children: React.ReactNode }
function Section({ title, children }: SectionProps) {
  return (
    <>
      <div className="p-6 space-y-4">
        <h2 className="text-xs font-bold text-gray-500 uppercase tracking-widest">{title}</h2>
        {children}
      </div>
      <div className="border-t border-gray-100" />
    </>
  )
}

export default function EditStudentPage() {
  const params   = useParams()
  const studentId = params?.studentId as string

  const [batches, setBatches]   = useState<Batch[]>([])
  const [loading, setLoading]   = useState(true)
  const [savedStatus, setSavedStatus] = useState('ACTIVE')
  const [saving, setSaving]     = useState(false)
  const [saved, setSaved]       = useState(false)
  const [error, setError]       = useState('')
  const [notFound, setNotFound] = useState(false)
  const [loginEmail, setLoginEmail] = useState('')  // original for account link
  const [studentName, setStudentName] = useState('')

  const [form, setForm] = useState({
    name: '',
    student_code: '',
    dob: '',
    gender: '',
    phone: '',
    parent_phone_whatsapp: '',
    address: '',
    school_name: '',
    admission_date: '',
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
      if (sErr || !student) { setNotFound(true); setLoading(false); return }

      setLoginEmail(student.login_email ?? '')
      setStudentName(student.name ?? '')
      setSavedStatus(student.account_status ?? 'ACTIVE')
      setForm({
        name:                  student.name ?? '',
        student_code:          student.student_code ?? '',
        dob:                   student.dob ?? '',
        gender:                student.gender ?? '',
        phone:                 student.phone ?? '',
        parent_phone_whatsapp: student.parent_phone_whatsapp ?? '',
        address:               student.address ?? '',
        school_name:           student.school_name ?? '',
        admission_date:        student.admission_date ?? '',
        class_level:           student.class_level != null ? String(student.class_level) : '',
        stream:                student.stream ?? '',
        batch_id:              student.batch_id ?? '',
        login_email:           student.login_email ?? '',
        is_login_enabled:      student.is_login_enabled ?? true,
        must_change_password:  student.must_change_password ?? false,
        account_status:        student.account_status ?? 'ACTIVE',
      })
      setLoading(false)
    }
    load()
  }, [studentId])

  function set(field: string, value: any) {
    setForm(prev => ({ ...prev, [field]: value }))
    setError('')
    setSaved(false)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name.trim())  { setError('Student name is required.'); return }
    if (!form.class_level)  { setError('Class is required.'); return }
    const classLevelInt = parseInt(form.class_level, 10)
    if (Number.isNaN(classLevelInt)) { setError('Class must be a valid number.'); return }

    setSaving(true); setError('')

    const { error: updateErr } = await supabase
      .from('students')
      .update({
        name:                  form.name.trim(),
        student_code:          form.student_code.trim() || null,
        dob:                   form.dob || null,
        gender:                form.gender || null,
        phone:                 form.phone.trim() || null,
        parent_phone_whatsapp: form.parent_phone_whatsapp.trim() || null,
        address:               form.address.trim() || null,
        school_name:           form.school_name.trim() || null,
        admission_date:        form.admission_date || null,
        class_level:           classLevelInt,
        stream:                form.stream || null,
        batch_id:              form.batch_id || null,
        login_email:           form.login_email.trim().toLowerCase() || null,
        is_login_enabled:      form.is_login_enabled,
        must_change_password:  form.must_change_password,
        ...statusChange(savedStatus, form.account_status),
      })
      .eq('id', studentId)

    if (updateErr) {
      setError(updateErr.message)
      setSaving(false)
      return
    }
    setSavedStatus(form.account_status)
    setSaving(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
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
        <Link href="/dashboard/admin/students"
          className="mt-4 inline-block text-sm text-blue-600 hover:underline">← Back to Students</Link>
      </div>
    )
  }

  const accountHref = `/dashboard/admin/student-accounts?search=${encodeURIComponent(loginEmail || studentName)}`

  return (
    <div className="max-w-2xl mx-auto space-y-6">

      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm">
        <Link href="/dashboard/admin/students" className="text-gray-500 hover:text-gray-700">← Students</Link>
        <span className="text-gray-300">/</span>
        <span className="text-gray-900 font-semibold">{studentName || 'Edit Student'}</span>
      </div>

      {/* Quick action bar */}
      <div className="flex items-center gap-3 flex-wrap">
        <Link href={accountHref}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold
                     text-violet-700 bg-violet-50 border border-violet-200 rounded-lg
                     hover:bg-violet-100 transition">
          🔑 Manage Login / Reset Password
        </Link>
        {form.phone && (
          <a href={`tel:${form.phone}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold
                       text-blue-700 bg-blue-50 border border-blue-200 rounded-lg
                       hover:bg-blue-100 transition">
            📞 Call Student
          </a>
        )}
        {form.parent_phone_whatsapp && (
          <a href={`https://wa.me/91${form.parent_phone_whatsapp.replace(/\D/g, '')}`}
             target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold
                       text-green-700 bg-green-50 border border-green-200 rounded-lg
                       hover:bg-green-100 transition">
            💬 WhatsApp Parent
          </a>
        )}
      </div>

      {saved && (
        <div className="px-4 py-3 rounded-lg bg-green-50 border border-green-100 text-sm text-green-700">
          ✓ Changes saved successfully.
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">

          <Section title="Personal Information">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Full Name *">
                <input type="text" value={form.name} onChange={e => set('name', e.target.value)}
                  placeholder="e.g. Rahul Sharma" className={inputCls} required />
              </Field>
              <Field label="Student Code">
                <input type="text" value={form.student_code} onChange={e => set('student_code', e.target.value)}
                  placeholder="e.g. BS2024001" className={inputCls} />
              </Field>
              <Field label="Date of Birth">
                <input type="date" value={form.dob} onChange={e => set('dob', e.target.value)} className={inputCls} />
              </Field>
              <Field label="Gender">
                <select value={form.gender} onChange={e => set('gender', e.target.value)} className={inputCls}>
                  <option value="">Select</option>
                  <option>Male</option><option>Female</option><option>Other</option>
                </select>
              </Field>
              <Field label="Student Phone">
                <input type="tel" value={form.phone} onChange={e => set('phone', e.target.value)}
                  placeholder="10-digit mobile" className={inputCls} />
              </Field>
              <Field label="Parent WhatsApp">
                <input type="tel" value={form.parent_phone_whatsapp}
                  onChange={e => set('parent_phone_whatsapp', e.target.value)}
                  placeholder="10-digit mobile" className={inputCls} />
              </Field>
              <Field label="School Name">
                <input type="text" value={form.school_name} onChange={e => set('school_name', e.target.value)}
                  placeholder="e.g. Delhi Public School" className={inputCls} />
              </Field>
              <Field label="Admission Date">
                <input type="date" value={form.admission_date} onChange={e => set('admission_date', e.target.value)}
                  className={inputCls} />
              </Field>
            </div>
            <Field label="Address">
              <textarea value={form.address} onChange={e => set('address', e.target.value)}
                rows={2} placeholder="Full address" className={inputCls} />
            </Field>
          </Section>

          <Section title="Academic Details">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Field label="Class *">
                <select value={form.class_level} onChange={e => set('class_level', e.target.value)}
                  className={inputCls} required>
                  <option value="">Select class</option>
                  {CLASSES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </Field>
              <Field label="Stream">
                <select value={form.stream} onChange={e => set('stream', e.target.value)} className={inputCls}>
                  <option value="">Select</option>
                  {STREAMS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="Batch">
                <select value={form.batch_id} onChange={e => set('batch_id', e.target.value)} className={inputCls}>
                  <option value="">No batch</option>
                  {batches.map(b => (
                    <option key={b.id} value={b.id}>
                      {b.name}{b.academic_year ? ` (${b.academic_year})` : ''}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </Section>

          <Section title="Login & Access">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Login Email"
                hint="Changing email here does NOT update Supabase Auth. Use Manage Login for that.">
                <input type="email" value={form.login_email}
                  onChange={e => set('login_email', e.target.value)}
                  placeholder="student@example.com" className={inputCls} />
              </Field>
              <Field label="Account Status">
                <select value={form.account_status} onChange={e => set('account_status', e.target.value)}
                  className={inputCls}>
                  <option value="ACTIVE">Active</option>
                  <option value="SUSPENDED">Suspended</option>
                  <option value="LEFT">Left</option>
                  {savedStatus === 'PENDING' && <option value="PENDING">Pending approval</option>}
                </select>
              </Field>
            </div>
            <div className="flex flex-wrap gap-5">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" checked={form.is_login_enabled}
                  onChange={e => set('is_login_enabled', e.target.checked)} />
                Login enabled
              </label>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" checked={form.must_change_password}
                  onChange={e => set('must_change_password', e.target.checked)} />
                Force password change on next login
              </label>
            </div>
            <div className="bg-violet-50 border border-violet-100 rounded-xl p-4 flex items-start gap-3">
              <span className="text-lg">🔑</span>
              <div>
                <p className="text-sm font-semibold text-violet-800">Password & Auth Management</p>
                <p className="text-xs text-violet-600 mt-0.5">
                  To reset the student's password, create or re-link their Supabase auth account,
                  or send a reset email — use the Student Accounts panel.
                </p>
                <Link href={accountHref}
                  className="inline-block mt-2 text-xs font-semibold text-violet-700 hover:underline">
                  → Open Student Accounts for {studentName || 'this student'}
                </Link>
              </div>
            </div>
          </Section>

          {error && (
            <div className="mx-6 mb-4 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-between px-6 py-4 bg-gray-50 border-t border-gray-200">
            <Link href="/dashboard/admin/students" className="text-sm text-gray-500 hover:text-gray-700">
              ← Back to Students
            </Link>
            <button type="submit" disabled={saving}
              className="px-5 py-2 bg-blue-700 text-white text-sm font-semibold rounded-lg
                         hover:bg-blue-800 transition disabled:opacity-60 disabled:cursor-not-allowed
                         flex items-center gap-2">
              {saving ? (
                <><svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"/>
                </svg>Saving…</>
              ) : 'Save Changes'}
            </button>
          </div>

        </div>
      </form>
    </div>
  )
}
