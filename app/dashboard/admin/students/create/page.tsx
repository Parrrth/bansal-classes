// app/dashboard/admin/students/create/page.tsx
'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type Batch = { id: string; name: string; academic_year: string | null }

const STREAMS = ['PCM', 'PCB', 'PCMB', 'Commerce', 'Arts', 'Foundation', 'Other']
// class_level is integer in DB. 13 = Dropper convention.
const CLASSES: { label: string; value: string }[] = [
  { label: '6',       value: '6'  },
  { label: '7',       value: '7'  },
  { label: '8',       value: '8'  },
  { label: '9',       value: '9'  },
  { label: '10',      value: '10' },
  { label: '11',      value: '11' },
  { label: '12',      value: '12' },
  { label: 'Dropper', value: '13' },
]

export default function CreateStudentPage() {
  const router = useRouter()
  const [batches, setBatches] = useState<Batch[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [created, setCreated] = useState(false)
  const [step, setStep] = useState<1 | 2>(1)

  const [form, setForm] = useState({
    name: '',
    student_code: '',
    dob: '',
    gender: '',
    phone: '',
    parent_phone: '',
    address: '',
    school_name: '',
    admission_date: new Date().toISOString().split('T')[0],
    class_level: '',
    stream: '',
    batch_id: '',
    login_email: '',
  })

  useEffect(() => {
    supabase.from('batches').select('id, name, academic_year').eq('is_active', true).order('name')
      .then(({ data }) => setBatches(data ?? []))
  }, [])

  function set(field: string, value: any) {
    setForm(prev => ({ ...prev, [field]: value }))
    setError('')
  }

  function validateStep1(): string {
    if (!form.name.trim()) return 'Student name is required.'
    if (!form.student_code.trim()) return 'Student code is required.'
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
    // Pressing Enter on the first step goes to the next one. Only the last step creates the student.
    if (step === 1) { handleNext(); return }
    if (!form.login_email.trim()) { setError("Enter the student's email address."); return }

    setSaving(true)
    setError('')

    try {
      const res = await fetch('/api/admin/create-student', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(form),
      })
      const result = await res.json()
      if (!res.ok) {
        setError(result?.error ?? 'Failed to create student.')
        setSaving(false)
        return
      }
      if (!result.emailSent) {
        // The record exists, so submitting again would add the student twice
        setCreated(true)
        setError('Student added, but the email with their login details could not be sent. Open Accounts and choose "Send new login details".')
        setSaving(false)
        return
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
      <div className="flex items-center gap-3">
        <Link href="/dashboard/admin/students" className="text-sm text-gray-500 hover:text-gray-700">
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
                ${step === i + 1 ? 'bg-white/30' : 'bg-gray-200'}`}>{i + 1}</span>
              {label}
            </div>
            {i === 0 && <span className="mx-1 text-gray-300">›</span>}
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit}>
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">

          {/* ── Step 1 ── */}
          {step === 1 && (
            <div className="p-6 space-y-5">
              <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">Personal Information</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Full Name *"><input type="text" value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Rahul Sharma" className={INPUT} /></Field>
                <Field label="Student Code *"><input type="text" value={form.student_code} onChange={e => set('student_code', e.target.value)} placeholder="e.g. BS2024001" className={INPUT} /></Field>
                <Field label="Date of Birth"><input type="date" value={form.dob} onChange={e => set('dob', e.target.value)} className={INPUT} /></Field>
                <Field label="Gender">
                  <select value={form.gender} onChange={e => set('gender', e.target.value)} className={INPUT}>
                    <option value="">Select</option>
                    <option>Male</option><option>Female</option><option>Other</option>
                  </select>
                </Field>
                <Field label="Student Phone"><input type="tel" value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="10-digit" className={INPUT} /></Field>
                <Field label="Parent WhatsApp"><input type="tel" value={form.parent_phone} onChange={e => set('parent_phone', e.target.value)} placeholder="10-digit" className={INPUT} /></Field>
                <Field label="School Name"><input type="text" value={form.school_name} onChange={e => set('school_name', e.target.value)} className={INPUT} /></Field>
                <Field label="Admission Date"><input type="date" value={form.admission_date} onChange={e => set('admission_date', e.target.value)} className={INPUT} /></Field>
              </div>
              <Field label="Address"><textarea value={form.address} onChange={e => set('address', e.target.value)} rows={2} className={INPUT} /></Field>

              <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide pt-2">Academic Details</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Field label="Class *">
                  <select value={form.class_level} onChange={e => set('class_level', e.target.value)} className={INPUT}>
                    <option value="">Select class</option>
                    {CLASSES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </select>
                </Field>
                <Field label="Stream">
                  <select value={form.stream} onChange={e => set('stream', e.target.value)} className={INPUT}>
                    <option value="">Select</option>
                    {STREAMS.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </Field>
                <Field label="Batch">
                  <select value={form.batch_id} onChange={e => set('batch_id', e.target.value)} className={INPUT}>
                    <option value="">No batch</option>
                    {batches.map(b => <option key={b.id} value={b.id}>{b.name}{b.academic_year ? ` (${b.academic_year})` : ''}</option>)}
                  </select>
                </Field>
              </div>
            </div>
          )}

          {/* ── Step 2 ── */}
          {step === 2 && (
            <div className="p-6 space-y-5">
              <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">Login & Access</h2>
              <Field label="Student Email *">
                <input type="email" required autoFocus value={form.login_email} onChange={e => set('login_email', e.target.value)}
                  placeholder="student@example.com" className={INPUT} />
              </Field>
              <p className="text-sm text-gray-600">
                We will create the login and email a temporary password to this address.
                The student chooses their own password the first time they sign in.
              </p>
            </div>
          )}

          {error && (
            <div className="mx-6 mb-4 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>
          )}

          <div className="flex items-center justify-between px-6 py-4 bg-gray-50 border-t border-gray-200">
            {step === 1 ? (
              <>
                <Link href="/dashboard/admin/students" className="text-sm text-gray-500 hover:text-gray-700">Cancel</Link>
                {/* Different keys: otherwise React turns this same button into the submit button during the click,
                    and the click that opens step 2 also submits the form */}
                <button key="next" type="button" onClick={handleNext} className="px-5 py-2 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition">Next: Login & Access →</button>
              </>
            ) : (
              <>
                <button type="button" onClick={() => setStep(1)} className="text-sm text-gray-500 hover:text-gray-700">← Back</button>
                <button key="create" type="submit" disabled={saving || created} className="px-5 py-2 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-2 transition">
                  {saving ? (<><svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"/></svg>Creating…</>) : 'Create Student'}
                </button>
              </>
            )}
          </div>
        </div>
      </form>
    </div>
  )
}

const INPUT = `w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
  focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50 transition bg-white`

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      {children}
    </div>
  )
}
