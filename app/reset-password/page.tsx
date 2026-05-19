// app/reset-password/page.tsx
'use client'

import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

function Spinner() {
  return (
    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
    </svg>
  )
}

function ResetPasswordInner() {
  const router       = useRouter()
  const searchParams = useSearchParams()
  const isFirstLogin = searchParams.get('reason') === 'first_login'

  const [password,   setPassword]   = useState('')
  const [confirm,    setConfirm]    = useState('')
  const [showPass,   setShowPass]   = useState(false)
  const [loading,    setLoading]    = useState(false)
  const [error,      setError]      = useState('')
  const [success,    setSuccess]    = useState('')
  const [sessionReady, setSessionReady] = useState(false)

  // Supabase sends the recovery token via URL hash — the client
  // picks it up automatically via onAuthStateChange
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN') {
        setSessionReady(true)
      }
    })
    // Also check if already signed in (first_login case)
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) setSessionReady(true)
    })
    return () => subscription.unsubscribe()
  }, [])

  async function handleReset(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)

    const { error: updateError } = await supabase.auth.updateUser({ password })

    if (updateError) {
      setError(updateError.message)
      setLoading(false)
      return
    }

    // If student first login — clear the must_change_password flag
    if (isFirstLogin) {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        await supabase
          .from('students')
          .update({ must_change_password: false })
          .eq('auth_user_id', user.id)
      }
    }

    setSuccess('Password updated successfully! Redirecting…')
    setTimeout(() => {
      // Determine where to redirect based on which table this user is in
      supabase.auth.getUser().then(async ({ data: { user } }) => {
        if (!user) { router.replace('/portal'); return }
        const { data: adminRow } = await supabase
          .from('admins')
          .select('id')
          .eq('auth_user_id', user.id)
          .maybeSingle()
        if (adminRow) {
          router.replace('/admin/dashboard')
        } else {
          router.replace('/dashboard/student')
        }
      })
    }, 1500)
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-md p-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {isFirstLogin ? 'Set Your Password' : 'Reset Password'}
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            {isFirstLogin
              ? 'Welcome! Please set a new password to secure your account.'
              : 'Enter and confirm your new password below.'}
          </p>
        </div>

        {!sessionReady && !isFirstLogin && (
          <div className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
            ⏳ Verifying your reset link… please wait.
          </div>
        )}

        {error && (
          <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
            ⚠️ {error}
          </div>
        )}
        {success && (
          <div className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-xl px-4 py-3">
            ✅ {success}
          </div>
        )}

        <form onSubmit={handleReset} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">New Password</label>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Min. 8 characters"
                required
                disabled={loading || (!sessionReady && !isFirstLogin)}
                autoComplete="new-password"
                className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm pr-16
                           focus:outline-none focus:ring-2 focus:ring-[#01696f] focus:border-transparent
                           disabled:opacity-50 transition"
              />
              <button
                type="button"
                onClick={() => setShowPass(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs font-medium"
              >
                {showPass ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Confirm Password</label>
            <input
              type="password"
              value={confirm}
              onChange={e => setConfirm(e.target.value)}
              placeholder="Re-enter password"
              required
              disabled={loading || (!sessionReady && !isFirstLogin)}
              autoComplete="new-password"
              className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm
                         focus:outline-none focus:ring-2 focus:ring-[#01696f] focus:border-transparent
                         disabled:opacity-50 transition"
            />
          </div>

          <button
            type="submit"
            disabled={loading || (!sessionReady && !isFirstLogin)}
            className="w-full py-2.5 rounded-xl text-white text-sm font-semibold transition
                       bg-[#01696f] hover:bg-[#0c4e54] disabled:opacity-60 disabled:cursor-not-allowed
                       flex items-center justify-center gap-2"
          >
            {loading ? <><Spinner /> Updating…</> : 'Update Password'}
          </button>
        </form>

        <p className="text-center text-xs text-gray-400">
          Remember your password?{' '}
          <a href="/portal" className="text-[#01696f] hover:underline font-medium">
            Sign In
          </a>
        </p>
      </div>
    </div>
  )
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-gray-300 border-t-gray-700 rounded-full animate-spin" />
      </div>
    }>
      <ResetPasswordInner />
    </Suspense>
  )
}