'use client'
// app/reset-password/request/_client.tsx
// Student or admin enters their registered email — /api/auth/forgot-password emails a link.
// They open it and choose a new password on /reset-password.

import { useState, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

function ForgotForm() {
  const name = useGlobalConfig().config?.name ?? 'Institute'
  const forAdmin = useSearchParams().get('tab') === 'admin'
  const login = `/portal?tab=${forAdmin ? 'admin' : 'student'}`

  const [email,   setEmail]   = useState('')
  const [loading, setLoading] = useState(false)
  const [sent,    setSent]    = useState(false)
  const [error,   setError]   = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error)
      // Shown for every address, so it does not reveal who has an account
      setSent(true)
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4 py-12">
      {/* Logo + title */}
      <div className="mb-8 text-center">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-teal-700 mb-4">
          <svg viewBox="0 0 24 24" fill="none" className="w-7 h-7 text-white" stroke="currentColor" strokeWidth={2}>
            <path d="M12 2L2 7l10 5 10-5-10-5z" />
            <path d="M2 17l10 5 10-5" />
            <path d="M2 12l10 5 10-5" />
          </svg>
        </div>
        <h1 className="text-xl font-semibold text-gray-900">{name}</h1>
        <p className="text-sm text-gray-500 mt-1">Password Recovery</p>
      </div>

      <div className="w-full max-w-sm bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
        {sent ? (
          /* ── Success state ───────────────────────────────────────── */
          <div className="p-8 text-center space-y-4">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-emerald-50 border border-emerald-100">
              <svg className="w-7 h-7 text-emerald-600" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </div>
            <div>
              <h2 className="text-base font-semibold text-gray-900">Check your inbox</h2>
              <p className="text-sm text-gray-500 mt-1.5">
                If <span className="font-medium text-gray-700">{email}</span> is registered,
                you&apos;ll receive a password reset link shortly.
              </p>
            </div>
            <p className="text-xs text-gray-400">
              Didn&apos;t receive it? Check your spam folder or contact your institute admin.
            </p>
            <a
              href={login}
              className="inline-block mt-2 text-sm text-teal-700 hover:underline font-medium"
            >
              ← Back to login
            </a>
          </div>
        ) : (
          /* ── Email entry form ────────────────────────────────────── */
          <div className="p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-gray-900">Forgot your password?</h2>
              <p className="text-sm text-gray-500 mt-1">
                Enter your registered email and we&apos;ll send you a secure reset link.
              </p>
              {forAdmin && (
                <p className="text-sm text-gray-600 mt-2">
                  Superadmins cannot reset by email. Please contact the platform team that set up your institute.
                </p>
              )}
            </div>

            {error && (
              <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-3.5 py-3">
                <svg className="w-4 h-4 mt-0.5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm-.75-9.25a.75.75 0 011.5 0v3.5a.75.75 0 01-1.5 0v-3.5zm.75 6a.75.75 0 100-1.5.75.75 0 000 1.5z" clipRule="evenodd" />
                </svg>
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="reset-email" className="block text-sm font-medium text-gray-700">
                  Registered Email
                </label>
                <input
                  id="reset-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@student.bansalclasses.com"
                  className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg
                             focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600
                             placeholder:text-gray-400 transition"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 bg-teal-700 hover:bg-teal-800 active:bg-teal-900
                           text-white text-sm font-medium rounded-lg transition
                           disabled:opacity-60 disabled:cursor-not-allowed
                           flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                    </svg>
                    Sending…
                  </>
                ) : (
                  'Send Reset Link'
                )}
              </button>
            </form>

            <p className="text-center text-xs text-gray-500 pt-1">
              Remembered it?{' '}
              <a href={login} className="text-teal-700 hover:underline font-medium">
                Back to login
              </a>
            </p>
          </div>
        )}
      </div>

      <p className="mt-8 text-xs text-gray-400 text-center">
        © {new Date().getFullYear()} {name}. All rights reserved.
      </p>
    </div>
  )
}

export default function ResetRequestClient() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-teal-700 border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <ForgotForm />
    </Suspense>
  )
}
