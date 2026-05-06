// app/dashboard/admin/students/create/page.tsx
'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type Batch = { id: string; name: string; academic_year: string | null }

const STREAMS = ['PCM', 'PCB', 'PCMB', 'Commerce', 'Arts', 'Foundation', 'Other']
const CLASSES = ['6th', '7th', '8th', '9th', '10th', '11th', '12th', 'Dropper', 'Other']

export default function CreateStudentPage() {
  const router = useRouter()
  const [batches, setBatches] = useState<Batch[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [step, setStep] = useState<1 | 2>(1)

  const [form, setForm] = useState({
    // Personal
    name: '',
    student_code: '',
    dob: '',
    gender: '',
    phone: '',
    parent_phone: '',
    address: '',
    // Academic
    class_level: '',
    stream: '',
    batch_id: '',
    // Login
    login_email: '',
    temp_password: '',
    create_login: false,
    is_login_enabled: true,
    must_change_password: true,
    account_status: 'ACTIVE',
  })

  useEffect(() => {
    supabase.from('batches').select('id, name, academic_year').order('name')
      .then(({ data }) => setBatches(data ?? []))
  }, [])

  function set(field: string, value: any) {
    setForm(prev => ({ ...prev, [field]: value }))
    setError('')
  }

  function validateStep1(): string {
    if (!form.name.trim()) return 'Student name is required.'
    if (!form.class_level) return 'Class is required.'
    return ''
  }

  function handleNext() {
    const e = validateStep1()
    if (e) { setError(e); return }
    setStep(2)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (form.create_login) {
      if (!form.login_email.trim()) { setError('Login email is required to create a login account.'); return }
      if (!form.temp_password || form.temp_password.length < 6) { setError('Temp password must be at least 6 characters.'); return }
    }

    setSaving(true)
    setError('')

    try {
      // 1. Insert student row
      const { data: newStudent, error: insertErr } = await supabase
        .from('students')
        .insert({
          name: form.name.trim(),
          student_code: form.student_code.trim() || null,
          dob: form.dob || null,
          gender: form.gender || null,
          phone: form.phone.trim() || null,
          parent_phone: form.parent_phone.trim() || null,
          address: form.address.trim() || null,
          class_level: form.class_level || null,
          stream: form.stream || null,
          batch_id: form.batch_id || null,
          login_email: form.create_login ? form.login_email.trim().toLowerCase() : null,
          is_login_enabled: form.create_login ? form.is_login_enabled : false,
          must_change_password: form.create_login ? form.must_change_password : true,
          account_status: form.account_status,
        })
        .select('id')
        .single()

      if (insertErr || !newStudent) {
        setError(insertErr?.message ?? 'Failed to create student.')
        setSaving(false)
        return
      }

      // 2. Optionally create auth user
      if (form.create_login) {
        const { data: session } = await supabase.auth.getSession()
        const token = session.session?.access_token
        if (!token) { setError('Admin session expired. Please log in again.'); setSaving(false); return }

        const res = await fetch('/api/admin/create-student-auth', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            studentId: newStudent.id,
            email: form.login_email.trim().toLowerCase(),
            password: form.temp_password,
          }),
        })
        const result = await res.json()
        if (!res.ok) {
          setError(result?.error ?? 'Student created but auth account failed. Set it up in Student Accounts.')
          setSaving(false)
          return
        }
      }

      router.push('/dashboard/admin/students')
      router.refresh()
    } catch {
      setError('Unexpected error. Please try again.')
      setSaving(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">

      {/* Header */}
      <div className="flex items-center gap-3">
        <Link href="/dashboard/admin/students"
              className="text-sm text-gray-500 hover:text-gray-700">
          ← Students
        </Link>
        <span className="text-gray-300">/</span>
        <h1 className="text-xl font-bold text-gray-900">Add New Student</h1>
      </div>

      {/* Step indicator */}
      <div className="flex items-center gap-0">
        {(['Personal & Academic', 'Login & Access'] as const).map((label, i) => (
          <div key={i} className="flex items-center">
            <div className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg
              ${step === i + 1 ? 'bg-blue-700 text-white' : 'text-gray-400'}`}>
              <span className={`h-5 w-5 rounded-full flex items-center justify-center text-xs
                ${step === i + 1 ? 'bg-white/30' : 'bg-gray-200'}`}>
                {i + 1}
              </span>
              {label}
            </div>
            {i === 0 && <span className="mx-1 text-gray-300">›</span>}
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit}>
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">

          {/* ── Step 1: Personal & Academic ── */}
          {step === 1 && (
            <div className="p-6 space-y-5">
              <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
                Personal Information
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Full Name *" required>
                  <input type="text" value={form.name} onChange={e => set('name', e.target.value)}
                         placeholder="e.g. Rahul Sharma" className={inputCls} required />
                </Field>
                <Field label="Student Code">
                  <input type="text" value={form.student_code} onChange={e => set('student_code', e.target.value)}
                         placeholder="e.g. BS2024001" className={inputCls} />
                </Field>
                <Field label="Date of Birth">
                  <input type="date" value={form.dob} onChange={e => set('dob', e.target.value)}
                         className={inputCls} />
                </Field>
                <Field label="Gender">
                  <select value={form.gender} onChange={e => set('gender', e.target.value)} className={inputCls}>
                    <option value="">Select</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </Field>
                <Field label="Student Phone">
                  <input type="tel" value={form.phone} onChange={e => set('phone', e.target.value)}
                         placeholder="10-digit mobile" className={inputCls} />
                </Field>
                <Field label="Parent Phone">
                  <input type="tel" value={form.parent_phone} onChange={e => set('parent_phone', e.target.value)}
                         placeholder="10-digit mobile" className={inputCls} />
                </Field>
              </div>

              <Field label="Address">
                <textarea value={form.address} onChange={e => set('address', e.target.value)}
                          rows={2} placeholder="Full address" className={inputCls} />
              </Field>

              <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide pt-2">
                Academic Details
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Field label="Class *" required>
                  <select value={form.class_level} onChange={e => set('class_level', e.target.value)}
                          className={inputCls} required>
                    <option value="">Select class</option>
                    {CLASSES.map(c => <option key={c} value={c}>{c}</option>)}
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
            </div>
          )}

          {/* ── Step 2: Login & Access ── */}
          {step === 2 && (
            <div className="p-6 space-y-5">
              <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
                Login & Access
              </h2>

              {/* Toggle create login */}
              <label className="flex items-start gap-3 p-4 rounded-xl border border-gray-200
                                 cursor-pointer hover:bg-gray-50 transition">
                <input type="checkbox" checked={form.create_login}
                       onChange={e => set('create_login', e.target.checked)}
                       className="mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-gray-900">Create login account now</p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Creates a Supabase auth user so the student can log in immediately.
                    You can also do this later from Student Accounts.
                  </p>
                </div>
              </label>

              {form.create_login && (
                <div className="space-y-4 pl-2 border-l-2 border-blue-100">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="Login Email *" required>
                      <input type="email" value={form.login_email}
                             onChange={e => set('login_email', e.target.value)}
                             placeholder="student@example.com" className={inputCls} />
                    </Field>
                    <Field label="Temp Password *" required>
                      <input type="text" value={form.temp_password}
                             onChange={e => set('temp_password', e.target.value)}
                             placeholder="Min 6 characters" className={inputCls} />
                    </Field>
                  </div>

                  <div className="flex flex-wrap gap-5">
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={form.is_login_enabled}
                             onChange={e => set('is_login_enabled', e.target.checked)} />
                      Login enabled
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={form.must_change_password}
                             onChange={e => set('must_change_password', e.target.checked)} />
                      Force password change on first login
                    </label>
                  </div>
                </div>
              )}

              <Field label="Account Status">
                <select value={form.account_status}
                        onChange={e => set('account_status', e.target.value)} className={inputCls}>
                  <option value="ACTIVE">Active</option>
                  <option value="SUSPENDED">Suspended</option>
                  <option value="LEFT">Left</option>
                </select>
              </Field>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="mx-6 mb-4 px-4 py-3 rounded-lg bg-red-50 border border-red-200
                            text-sm text-red-700">
              {error}
            </div>
          )}

          {/* Footer actions */}
          <div className="flex items-center justify-between px-6 py-4 bg-gray-50
                          border-t border-gray-200">
            {step === 1 ? (
              <>
                <Link href="/dashboard/admin/students"
                      className="text-sm text-gray-500 hover:text-gray-700">
                  Cancel
                </Link>
                <button type="button" onClick={handleNext}
                        className="px-5 py-2 bg-blue-700 text-white text-sm font-semibold
                                   rounded-lg hover:bg-blue-800 transition">
                  Next: Login & Access →
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={() => setStep(1)}
                        className="text-sm text-gray-500 hover:text-gray-700">
                  ← Back
                </button>
                <button type="submit" disabled={saving}
                        className="px-5 py-2 bg-blue-700 text-white text-sm font-semibold
                                   rounded-lg hover:bg-blue-800 transition
                                   disabled:opacity-60 disabled:cursor-not-allowed
                                   flex items-center gap-2">
                  {saving ? (
                    <>
                      <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"/>
                      </svg>
                      Creating…
                    </>
                  ) : 'Create Student'}
                </button>
              </>
            )}
          </div>
        </div>
      </form>
    </div>
  )
}

// Helpers
const inputCls = `w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
                  focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent
                  disabled:opacity-50 transition bg-white`

function Field({ label, children, required }: {
  label: string; children: React.ReactNode; required?: boolean
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">
        {label}{required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {children}
    </div>
  )
}