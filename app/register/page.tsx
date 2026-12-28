'use client'
// app/register/page.tsx
// Student self-registration page – only active when allow_student_self_register = true in tenant_settings.

import { useState, useEffect } from 'react'
import { useGlobalConfig } from '@/context/GlobalConfigContext'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

type Step = 1 | 2 | 3

interface FormData {
  // Step 1 – Personal
  name: string
  email: string
  phone: string
  password: string
  confirmPassword: string
  dob: string
  gender: string
  address: string
  // Step 2 – Guardian
  guardianName: string
  guardianPhone: string
  guardianRelation: string
  // Step 3 – Academic
  classLevel: string
  stream: string
  schoolName: string
}

const INITIAL: FormData = {
  name: '', email: '', phone: '', password: '', confirmPassword: '',
  dob: '', gender: '', address: '',
  guardianName: '', guardianPhone: '', guardianRelation: 'Father',
  classLevel: '', stream: '', schoolName: '',
}

function FieldError({ msg }: { msg?: string }) {
  if (!msg) return null
  return <p className="text-xs text-red-600 mt-1">{msg}</p>
}

export default function RegisterPage() {
  const { config } = useGlobalConfig()
  const router = useRouter()
  const [step, setStep] = useState<Step>(1)
  const [form, setForm] = useState<FormData>(INITIAL)
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({})
  const [globalError, setGlobalError] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [featureEnabled, setFeatureEnabled] = useState<boolean | null>(null)

  // Check if feature is enabled before rendering form
  useEffect(() => {
    fetch('/api/public/register-status')
      .then(r => r.json())
      .then(d => setFeatureEnabled(!!d.enabled))
      .catch(() => setFeatureEnabled(false))
  }, [])

  function set(field: keyof FormData, value: string) {
    setForm(f => ({ ...f, [field]: value }))
    setErrors(e => ({ ...e, [field]: undefined }))
  }

  function validateStep1(): boolean {
    const e: Partial<Record<keyof FormData, string>> = {}
    if (!form.name.trim()) e.name = 'Full name is required'
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = 'Valid email is required'
    if (!form.phone.trim() || !/^[6-9]\d{9}$/.test(form.phone.replace(/\s/g, ''))) e.phone = 'Enter a valid 10-digit Indian mobile number'
    if (!form.password || form.password.length < 8) e.password = 'Password must be at least 8 characters'
    if (form.password !== form.confirmPassword) e.confirmPassword = 'Passwords do not match'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  function validateStep2(): boolean {
    const e: Partial<Record<keyof FormData, string>> = {}
    if (!form.guardianName.trim()) e.guardianName = 'Guardian name is required'
    if (!form.guardianPhone.trim() || !/^[6-9]\d{9}$/.test(form.guardianPhone.replace(/\s/g, ''))) e.guardianPhone = 'Enter a valid 10-digit mobile number'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  function validateStep3(): boolean {
    const e: Partial<Record<keyof FormData, string>> = {}
    if (!form.classLevel || isNaN(Number(form.classLevel))) e.classLevel = 'Class is required'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  function nextStep() {
    if (step === 1 && validateStep1()) setStep(2)
    else if (step === 2 && validateStep2()) setStep(3)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!validateStep3()) return
    setLoading(true)
    setGlobalError('')
    try {
      const res = await fetch('/api/public/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await res.json()
      if (!res.ok) {
        setGlobalError(data.error ?? 'Registration failed. Please try again.')
        setLoading(false)
        return
      }
      setSuccess(true)
    } catch {
      setGlobalError('Something went wrong. Please try again.')
      setLoading(false)
    }
  }

  // ── Loading state while checking feature flag
  if (featureEnabled === null) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-teal-700 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  // ── Feature disabled
  if (!featureEnabled) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4">
        <div className="w-full max-w-sm bg-white rounded-2xl shadow-sm border border-gray-200 p-8 text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-gray-100 mb-4">
            <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
            </svg>
          </div>
          <h1 className="text-lg font-semibold text-gray-900 mb-2">Registration Closed</h1>
          <p className="text-sm text-gray-500 mb-6">Student self-registration is not currently open. Please contact the institute for admission.</p>
          <Link href="/portal" className="text-sm text-teal-600 hover:text-teal-800 font-medium hover:underline transition">
            ← Back to Login
          </Link>
        </div>
      </div>
    )
  }

  // ── Success state
  if (success) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4">
        <div className="w-full max-w-sm bg-white rounded-2xl shadow-sm border border-gray-200 p-8 text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-teal-50 border border-teal-100 mb-4">
            <svg className="w-6 h-6 text-teal-600" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h1 className="text-lg font-semibold text-gray-900 mb-2">Registration Submitted!</h1>
          <p className="text-sm text-gray-500 mb-1">Your account has been created and is pending activation by the institute admin.</p>
          <p className="text-sm text-gray-500 mb-6">You will be able to log in once your account is approved.</p>
          <Link href="/portal" className="inline-block w-full py-2.5 px-4 bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium rounded-lg transition text-center">
            Go to Login
          </Link>
        </div>
      </div>
    )
  }

  // ── Step indicator
  const stepLabels = ['Personal Details', 'Guardian Info', 'Academic Details']

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4 py-12">
      {/* Header */}
      <div className="mb-8 text-center">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-teal-700 mb-4">
          <svg viewBox="0 0 24 24" fill="none" className="w-7 h-7 text-white" stroke="currentColor" strokeWidth={2}>
            <path d="M12 2L2 7l10 5 10-5-10-5z" />
            <path d="M2 17l10 5 10-5" />
            <path d="M2 12l10 5 10-5" />
          </svg>
        </div>
        <h1 className="text-xl font-semibold text-gray-900">Student Registration</h1>
        <p className="text-sm text-gray-500 mt-1">Create your student account</p>
      </div>

      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
        {/* Step progress */}
        <div className="flex border-b border-gray-200">
          {stepLabels.map((label, i) => (
            <div
              key={i}
              className={`flex-1 py-3 text-center text-xs font-medium transition-colors ${
                step === i + 1
                  ? 'text-teal-700 border-b-2 border-teal-700 bg-white'
                  : step > i + 1
                  ? 'text-teal-600 bg-teal-50'
                  : 'text-gray-400 bg-gray-50'
              }`}
            >
              <span className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-xs mr-1.5 ${
                step > i + 1 ? 'bg-teal-600 text-white' : step === i + 1 ? 'bg-teal-700 text-white' : 'bg-gray-200 text-gray-500'
              }`}>{step > i + 1 ? '✓' : i + 1}</span>
              <span className="hidden sm:inline">{label}</span>
            </div>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="p-6">
          {globalError && (
            <div className="flex items-start gap-2.5 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-3.5 py-3 mb-4">
              <svg className="w-4 h-4 mt-0.5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm-.75-9.25a.75.75 0 011.5 0v3.5a.75.75 0 01-1.5 0v-3.5zm.75 6a.75.75 0 100-1.5.75.75 0 000 1.5z" clipRule="evenodd" />
              </svg>
              <span>{globalError}</span>
            </div>
          )}

          {/* ── STEP 1 */}
          {step === 1 && (
            <div className="space-y-4">
              <h2 className="text-sm font-semibold text-gray-700 mb-2">Personal Details</h2>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-gray-700">Full Name <span className="text-red-500">*</span></label>
                <input type="text" value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Rahul Sharma" className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 placeholder:text-gray-400 transition" />
                <FieldError msg={errors.name} />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-gray-700">Email Address <span className="text-red-500">*</span></label>
                <input type="email" value={form.email} onChange={e => set('email', e.target.value)} placeholder="you@example.com" className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 placeholder:text-gray-400 transition" />
                <FieldError msg={errors.email} />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-gray-700">Mobile Number <span className="text-red-500">*</span></label>
                <input type="tel" value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="9876543210" maxLength={10} className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 placeholder:text-gray-400 transition" />
                <FieldError msg={errors.phone} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-gray-700">Password <span className="text-red-500">*</span></label>
                  <input type="password" value={form.password} onChange={e => set('password', e.target.value)} placeholder="Min 8 chars" className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 placeholder:text-gray-400 transition" />
                  <FieldError msg={errors.password} />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-gray-700">Confirm Password <span className="text-red-500">*</span></label>
                  <input type="password" value={form.confirmPassword} onChange={e => set('confirmPassword', e.target.value)} placeholder="Repeat password" className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 placeholder:text-gray-400 transition" />
                  <FieldError msg={errors.confirmPassword} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-gray-700">Date of Birth</label>
                  <input type="date" value={form.dob} onChange={e => set('dob', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 transition" />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-gray-700">Gender</label>
                  <select value={form.gender} onChange={e => set('gender', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 transition">
                    <option value="">Select</option>
                    <option>Male</option>
                    <option>Female</option>
                    <option>Other</option>
                  </select>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-gray-700">Address</label>
                <textarea value={form.address} onChange={e => set('address', e.target.value)} rows={2} placeholder="Full residential address" className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 placeholder:text-gray-400 transition resize-none" />
              </div>
            </div>
          )}

          {/* ── STEP 2 */}
          {step === 2 && (
            <div className="space-y-4">
              <h2 className="text-sm font-semibold text-gray-700 mb-2">Guardian / Parent Information</h2>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-gray-700">Guardian Full Name <span className="text-red-500">*</span></label>
                <input type="text" value={form.guardianName} onChange={e => set('guardianName', e.target.value)} placeholder="e.g. Ramesh Sharma" className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 placeholder:text-gray-400 transition" />
                <FieldError msg={errors.guardianName} />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-gray-700">Guardian Mobile <span className="text-red-500">*</span></label>
                <input type="tel" value={form.guardianPhone} onChange={e => set('guardianPhone', e.target.value)} placeholder="9876543210" maxLength={10} className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 placeholder:text-gray-400 transition" />
                <FieldError msg={errors.guardianPhone} />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-gray-700">Relation</label>
                <select value={form.guardianRelation} onChange={e => set('guardianRelation', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 transition">
                  <option>Father</option>
                  <option>Mother</option>
                  <option>Guardian</option>
                  <option>Sibling</option>
                  <option>Other</option>
                </select>
              </div>
            </div>
          )}

          {/* ── STEP 3 */}
          {step === 3 && (
            <div className="space-y-4">
              <h2 className="text-sm font-semibold text-gray-700 mb-2">Academic Details</h2>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-gray-700">Class / Grade <span className="text-red-500">*</span></label>
                <select value={form.classLevel} onChange={e => set('classLevel', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 transition">
                  <option value="">Select class</option>
                  {[6,7,8,9,10,11,12].map(c => <option key={c} value={String(c)}>Class {c}</option>)}
                </select>
                <FieldError msg={errors.classLevel} />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-gray-700">Stream</label>
                <select value={form.stream} onChange={e => set('stream', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 transition">
                  <option value="">Select stream (if applicable)</option>
                  <option>Science (PCM)</option>
                  <option>Science (PCB)</option>
                  <option>Commerce</option>
                  <option>Arts</option>
                  <option>N/A</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-gray-700">School Name</label>
                <input type="text" value={form.schoolName} onChange={e => set('schoolName', e.target.value)} placeholder="e.g. DPS Indore" className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 placeholder:text-gray-400 transition" />
              </div>
              <p className="text-xs text-gray-400 bg-gray-50 rounded-lg p-3">
                Your account will be reviewed by the institute admin before you can log in.
              </p>
            </div>
          )}

          {/* ── Navigation buttons */}
          <div className="flex gap-3 mt-6">
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep(s => (s - 1) as Step)}
                className="flex-1 py-2.5 px-4 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition"
              >
                ← Back
              </button>
            )}
            {step < 3 ? (
              <button
                type="button"
                onClick={nextStep}
                className="flex-1 py-2.5 px-4 bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium rounded-lg transition"
              >
                Continue →
              </button>
            ) : (
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-2.5 px-4 bg-teal-700 hover:bg-teal-800 active:bg-teal-900 text-white text-sm font-medium rounded-lg transition disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                    </svg>
                    Submitting…
                  </>
                ) : 'Submit Registration'}
              </button>
            )}
          </div>
        </form>

        <div className="px-6 pb-6 text-center">
          <p className="text-sm text-gray-500">
            Already have an account?{' '}
            <Link href="/portal" className="text-teal-600 hover:text-teal-800 font-medium hover:underline transition">
              Sign in
            </Link>
          </p>
        </div>
      </div>

      <p className="mt-8 text-xs text-gray-400 text-center">
        © {new Date().getFullYear()} {config?.name ?? 'Institute'}. All rights reserved.
      </p>
    </div>
  )
}
