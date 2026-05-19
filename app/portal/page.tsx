'use client'

import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

type Tab = 'student' | 'admin'

const ERROR_MESSAGES: Record<string, string> = {
  account_inactive: 'Your account has been deactivated. Contact the institute.',
  access_denied: 'Your admin account has been suspended.',
  auth_callback_failed: 'Authentication failed. Please try again.',
}

function PortalForm() {
  const router = useRouter()
  const searchParams = useSearchParams()

  // Default to 'admin' tab so superadmin/admin users land correctly
  const initialTab = (searchParams.get('tab') as Tab) ?? 'admin'
  const [tab, setTab] = useState<Tab>(initialTab)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  useEffect(() => {
    const urlError = searchParams.get('error')
    if (urlError && ERROR_MESSAGES[urlError]) setError(ERROR_MESSAGES[urlError])
  }, [searchParams])

  useEffect(() => {
    setError('')
    setEmail('')
    setPassword('')
  }, [tab])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)

    const supabase = createClient()

    try {
      // Step 1: Sign in with Supabase Auth
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      })

      if (signInError || !data.user) {
        setError('Invalid email or password. Please check and try again.')
        setLoading(false)
        return
      }

      const userId = data.user.id

      if (tab === 'admin') {
        // Step 2a: Look up admin by auth_user_id
        // Use maybeSingle — never throws on missing row
        const { data: admin, error: adminErr } = await supabase
          .from('admins')
          .select('id, role, is_active')
          .eq('auth_user_id', userId)
          .maybeSingle()

        if (adminErr) {
          console.error('Admin lookup error:', adminErr)
          setError('Could not verify admin account. Please try again.')
          await supabase.auth.signOut()
          setLoading(false)
          return
        }

        if (!admin) {
          // Auth succeeded but no admins row — wrong tab or not an admin
          setError(
            'No admin account found for this email. If you are a student, use the Student tab.'
          )
          await supabase.auth.signOut()
          setLoading(false)
          return
        }

        if (!admin.is_active) {
          setError('Your admin account has been suspended. Contact the platform administrator.')
          await supabase.auth.signOut()
          setLoading(false)
          return
        }

        // Redirect based on role
        if (admin.role === 'superadmin') {
          router.replace('/admin/superadmin')
        } else {
          router.replace('/dashboard/admin')
        }

      } else {
        // Step 2b: Look up student by auth_user_id
        const { data: student, error: studentErr } = await supabase
          .from('students')
          .select('id, account_status, is_login_enabled, must_change_password')
          .eq('auth_user_id', userId)
          .maybeSingle()

        if (studentErr) {
          console.error('Student lookup error:', studentErr)
          setError('Could not verify student account. Please try again.')
          await supabase.auth.signOut()
          setLoading(false)
          return
        }

        if (!student) {
          setError(
            'No student account found for this email. If you are an admin, use the Admin tab.'
          )
          await supabase.auth.signOut()
          setLoading(false)
          return
        }

        if (student.account_status !== 'ACTIVE' || !student.is_login_enabled) {
          setError('Your account is inactive. Please contact the institute.')
          await supabase.auth.signOut()
          setLoading(false)
          return
        }

        if (student.must_change_password) {
          router.replace('/dashboard/student/change-password')
          return
        }

        router.replace('/dashboard/student')
      }

    } catch (err) {
      console.error('Login error:', err)
      setError('Something went wrong. Please try again.')
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4 py-12">
      {/* Brand */}
      <div className="mb-8 text-center">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-teal-700 mb-4">
          <svg viewBox="0 0 24 24" fill="none" className="w-7 h-7 text-white" stroke="currentColor" strokeWidth={2}>
            <path d="M12 2L2 7l10 5 10-5-10-5z" />
            <path d="M2 17l10 5 10-5" />
            <path d="M2 12l10 5 10-5" />
          </svg>
        </div>
        <h1 className="text-xl font-semibold text-gray-900">Bansal Classes</h1>
        <p className="text-sm text-gray-500 mt-1">Student &amp; Admin Portal</p>
      </div>

      {/* Card */}
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">

        {/* Tabs */}
        <div className="flex border-b border-gray-200">
          {(['admin', 'student'] as Tab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`flex-1 py-3.5 text-sm font-medium transition-colors focus:outline-none ${
                tab === t
                  ? 'text-teal-700 border-b-2 border-teal-700 bg-white'
                  : 'text-gray-500 hover:text-gray-700 bg-gray-50'
              }`}
            >
              {t === 'admin' ? 'Admin Login' : 'Student Login'}
            </button>
          ))}
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">

          {/* Error banner */}
          {error && (
            <div className="flex items-start gap-2.5 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-3.5 py-3">
              <svg className="w-4 h-4 mt-0.5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm-.75-9.25a.75.75 0 011.5 0v3.5a.75.75 0 01-1.5 0v-3.5zm.75 6a.75.75 0 100-1.5.75.75 0 000 1.5z" clipRule="evenodd" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          {/* Email */}
          <div className="space-y-1.5">
            <label htmlFor="email" className="block text-sm font-medium text-gray-700">
              {tab === 'admin' ? 'Admin Email' : 'Student Email'}
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={
                tab === 'admin'
                  ? 'admin@bansalclasses.com'
                  : 'you@student.bansalclasses.com'
              }
              className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 placeholder:text-gray-400 transition"
            />
          </div>

          {/* Password */}
          <div className="space-y-1.5">
            <label htmlFor="password" className="block text-sm font-medium text-gray-700">
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 pr-10 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 placeholder:text-gray-400 transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 bg-teal-700 hover:bg-teal-800 active:bg-teal-900 text-white text-sm font-medium rounded-lg transition disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-2"
          >
            {loading ? (
              <>
                <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                </svg>
                Signing in…
              </>
            ) : (
              `Sign in as ${tab === 'admin' ? 'Admin' : 'Student'}`
            )}
          </button>

          {/* Forgot password — students only */}
          {tab === 'student' && (
            <p className="text-center text-xs text-gray-500 pt-1">
              Forgot your password?{' '}
              <a href="/reset-password" className="text-teal-700 hover:underline font-medium">
                Reset it
              </a>
            </p>
          )}

        </form>
      </div>

      <p className="mt-8 text-xs text-gray-400 text-center">
        © {new Date().getFullYear()} Bansal Classes. All rights reserved.
      </p>
    </div>
  )
}

export default function PortalPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-teal-700 border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <PortalForm />
    </Suspense>
  )
}