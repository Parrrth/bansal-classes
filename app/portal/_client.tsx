'use client'
// app/portal/_client.tsx
// Moved from page.tsx so we can add server-side metadata (noindex) on the parent
// while keeping the interactive login form in a client component.

import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

type Tab = 'student' | 'admin'

const ERROR_MESSAGES: Record<string, string> = {
  account_inactive: 'Your account has been deactivated. Contact the institute.',
  access_denied: 'Your admin account has been suspended.',
  auth_callback_failed: 'Authentication failed. Please try again.',
}

const API_ERROR_MESSAGES: Record<string, string> = {
  no_admin_account: 'No admin account found for this email. If you are a student, use the Student tab.',
  no_student_account: 'No student account found for this email. If you are an admin, use the Admin tab.',
  account_suspended: 'Your admin account has been suspended. Contact the platform administrator.',
  account_inactive: 'Your account is inactive. Please contact the institute.',
}

function PortalForm() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const initialTab = (searchParams.get('tab') as Tab) ?? 'student'
  const [tab, setTab] = useState<Tab>(initialTab)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [selfRegisterEnabled, setSelfRegisterEnabled] = useState(false)

  useEffect(() => {
    const urlError = searchParams.get('error')
    if (urlError && ERROR_MESSAGES[urlError]) setError(ERROR_MESSAGES[urlError])
  }, [searchParams])

  useEffect(() => {
    setError('')
    setEmail('')
    setPassword('')
  }, [tab])

  // Check if self-registration is open (for showing Register link on student tab)
  useEffect(() => {
    fetch('/api/public/register-status')
      .then(r => r.json())
      .then(d => setSelfRegisterEnabled(!!d.enabled))
      .catch(() => {})
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)

    const supabase = createClient()

    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      })

      if (signInError || !data.user || !data.session) {
        setError('Invalid email or password. Please check and try again.')
        setLoading(false)
        return
      }

      const res = await fetch('/api/auth/verify-role', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${data.session.access_token}`,
        },
        body: JSON.stringify({ tab }),
      })

      const result = await res.json()

      if (!res.ok) {
        await supabase.auth.signOut()
        const msg = API_ERROR_MESSAGES[result.error]
          ?? 'Could not verify your account. Please try again.'
        setError(msg)
        setLoading(false)
        return
      }

      router.replace(result.redirectTo)

    } catch (err) {
      console.error('Login error:', err)
      setError('Something went wrong. Please try again.')
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4 py-12">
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

      <div className="w-full max-w-sm bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="flex border-b border-gray-200">
          {(['student', 'admin'] as Tab[]).map((t) => (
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
              {t === 'student' ? 'Student Login' : 'Admin Login'}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2.5 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-3.5 py-3">
              <svg className="w-4 h-4 mt-0.5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm-.75-9.25a.75.75 0 011.5 0v3.5a.75.75 0 01-1.5 0v-3.5zm.75 6a.75.75 0 100-1.5.75.75 0 000 1.5z" clipRule="evenodd" />
              </svg>
              <span>{error}</span>
            </div>
          )}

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
              placeholder={tab === 'admin' ? 'admin@bansalclasses.com' : 'you@student.bansalclasses.com'}
              className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 placeholder:text-gray-400 transition"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="password" className="block text-sm font-medium text-gray-700">
                Password
              </label>
              {/* Forgot password — only shown on student tab */}
              {tab === 'student' && (
                <a
                  href="/reset-password/request"
                  className="text-xs text-teal-600 hover:text-teal-800 hover:underline font-medium transition"
                  tabIndex={0}
                >
                  Forgot password?
                </a>
              )}
            </div>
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
              `Sign in as ${tab === 'student' ? 'Student' : 'Admin'}`
            )}
          </button>

          {/* Self-registration link — only visible on student tab when feature is enabled */}
          {tab === 'student' && selfRegisterEnabled && (
            <p className="text-center text-sm text-gray-500 pt-1">
              New student?{' '}
              <Link href="/register" className="text-teal-600 hover:text-teal-800 font-medium hover:underline transition">
                Register here
              </Link>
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

export default function PortalPageClient() {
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
