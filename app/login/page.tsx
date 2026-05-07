// app/login/page.tsx
'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

const supabase = createClient()

const FEATURES = [
  { icon: '📊', text: 'Full attendance & exam tracking' },
  { icon: '💰', text: 'Fee management & payment history' },
  { icon: '📢', text: 'Live announcements & timetable' },
  { icon: '🎓', text: 'Manage students, batches & results' },
]

type Mode = 'login' | 'forgot'

export default function AdminLoginPage() {
  const router = useRouter()
  const { config } = useGlobalConfig()
  const instituteName = config?.name ?? 'Bansal Classes'
  const logoUrl       = config?.logo_url ?? null

  const [mode, setMode]         = useState<Mode>('login')
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [error, setError]       = useState('')
  const [success, setSuccess]   = useState('')
  const [loading, setLoading]   = useState(false)
  const [mounted, setMounted]   = useState(false)

  useEffect(() => { setMounted(true) }, [])

  // ── Login ──────────────────────────────────────────────
  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')

    const { data: authData, error: authError } =
      await supabase.auth.signInWithPassword({ email, password })

    if (authError || !authData.user) {
      setError(authError?.message ?? 'Login failed. Check your credentials.')
      setLoading(false)
      return
    }

    await new Promise(res => setTimeout(res, 300))
    const { data: { session } } = await supabase.auth.getSession()

    if (!session) {
      setError('Session could not be established. Please try again.')
      await supabase.auth.signOut()
      setLoading(false)
      return
    }

    const { data: adminRow, error: adminError } = await supabase
      .from('admins')
      .select('id')
      .eq('auth_user_id', session.user.id)
      .maybeSingle()

    if (adminError) {
      setError('Unable to verify admin access. Please try again.')
      await supabase.auth.signOut()
      setLoading(false)
      return
    }

    if (!adminRow) {
      setError('This portal is for admins only. Are you a student?')
      await supabase.auth.signOut()
      setLoading(false)
      return
    }

    router.push('/dashboard/admin')
    router.refresh()
  }

  // ── Forgot Password ────────────────────────────────────
  async function handleForgotPassword(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    setSuccess('')

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    })

    setLoading(false)

    if (error) {
      setError(error.message)
    } else {
      setSuccess(
        'Password reset link sent! Check your email inbox (and spam folder).'
      )
    }
  }

  return (
    <div className="min-h-screen flex">

      {/* ── LEFT: Branded Panel ── */}
      <div className="hidden lg:flex lg:w-1/2 flex-col justify-between p-12
                      bg-gradient-to-br from-blue-900 via-blue-800 to-indigo-900
                      text-white relative overflow-hidden">
        <div className="absolute top-[-80px] right-[-80px] w-[320px] h-[320px]
                        rounded-full bg-white/5 pointer-events-none" />
        <div className="absolute bottom-[-60px] left-[-60px] w-[240px] h-[240px]
                        rounded-full bg-white/5 pointer-events-none" />

        <div className="relative z-10 flex items-center gap-3">
          {logoUrl ? (
            <img src={logoUrl} alt={instituteName} className="h-12 w-auto object-contain" />
          ) : (
            <div className="h-12 w-12 rounded-xl bg-white/20 flex items-center justify-center text-2xl font-bold">
              {instituteName.charAt(0)}
            </div>
          )}
          <span className="text-xl font-semibold">{instituteName}</span>
        </div>

        <div className="relative z-10 space-y-6">
          <h1 className="text-4xl font-bold leading-tight">
            Manage your institute<br />
            <span className="text-blue-300">with confidence.</span>
          </h1>
          <p className="text-blue-200 text-lg max-w-xs">
            The complete admin portal for attendance, fees, exams and more.
          </p>
          <ul className="space-y-3 pt-2">
            {FEATURES.map((f, i) => (
              <li key={i} className="flex items-center gap-3 text-blue-100">
                <span className="text-xl">{f.icon}</span>
                <span className="text-sm">{f.text}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative z-10 text-blue-300 text-xs">
          © {new Date().getFullYear()} {instituteName}. All rights reserved.
        </p>
      </div>

      {/* ── RIGHT: Form Panel ── */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 bg-white">
        <div
          className="w-full max-w-sm space-y-8"
          style={{ opacity: mounted ? 1 : 0, transition: 'opacity 0.4s ease' }}
        >
          {/* Mobile logo */}
          <div className="lg:hidden text-center">
            {logoUrl && (
              <img src={logoUrl} alt={instituteName} className="h-10 mx-auto mb-2 object-contain" />
            )}
            <p className="text-gray-500 text-sm">{instituteName}</p>
          </div>

          {/* ── LOGIN MODE ── */}
          {mode === 'login' && (
            <>
              <div>
                <h2 className="text-2xl font-bold text-gray-900">Admin Sign In</h2>
                <p className="mt-1 text-sm text-gray-500">
                  Enter your credentials to access the admin portal.
                </p>
              </div>

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                    Email
                  </label>
                  <input
                    id="email" type="email" autoComplete="email" required
                    value={email} onChange={e => setEmail(e.target.value)}
                    placeholder="admin@example.com" disabled={loading}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
                               focus:outline-none focus:ring-2 focus:ring-blue-500
                               focus:border-transparent disabled:opacity-50 transition"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="password" className="block text-sm font-medium text-gray-700">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => { setMode('forgot'); setError(''); setSuccess('') }}
                      className="text-xs text-blue-600 hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <input
                    id="password" type="password" autoComplete="current-password" required
                    value={password} onChange={e => setPassword(e.target.value)}
                    placeholder="••••••••" disabled={loading}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
                               focus:outline-none focus:ring-2 focus:ring-blue-500
                               focus:border-transparent disabled:opacity-50 transition"
                  />
                </div>

                {error && (
                  <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {error}
                  </div>
                )}

                <button
                  type="submit" disabled={loading}
                  className="w-full py-2.5 px-4 bg-blue-700 hover:bg-blue-800 text-white
                             font-semibold rounded-lg text-sm transition
                             disabled:opacity-60 disabled:cursor-not-allowed
                             focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                >
                  {loading ? (
                    <span className="flex items-center justify-center gap-2">
                      <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                      </svg>
                      Signing in…
                    </span>
                  ) : 'Sign In'}
                </button>
              </form>

              <p className="text-center text-sm text-gray-500">
                Are you a student?{' '}
                <Link href="/login/student" className="text-blue-700 hover:underline font-medium">
                  Student login →
                </Link>
              </p>
            </>
          )}

          {/* ── FORGOT PASSWORD MODE ── */}
          {mode === 'forgot' && (
            <>
              <div>
                <h2 className="text-2xl font-bold text-gray-900">Reset Password</h2>
                <p className="mt-1 text-sm text-gray-500">
                  Enter your admin email and we&apos;ll send a reset link.
                </p>
              </div>

              <form onSubmit={handleForgotPassword} className="space-y-4">
                <div>
                  <label htmlFor="reset-email" className="block text-sm font-medium text-gray-700 mb-1">
                    Email
                  </label>
                  <input
                    id="reset-email" type="email" required
                    value={email} onChange={e => setEmail(e.target.value)}
                    placeholder="admin@example.com" disabled={loading}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
                               focus:outline-none focus:ring-2 focus:ring-blue-500
                               focus:border-transparent disabled:opacity-50 transition"
                  />
                </div>

                {error && (
                  <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {error}
                  </div>
                )}
                {success && (
                  <div className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
                    {success}
                  </div>
                )}

                <button
                  type="submit" disabled={loading}
                  className="w-full py-2.5 px-4 bg-blue-700 hover:bg-blue-800 text-white
                             font-semibold rounded-lg text-sm transition
                             disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {loading ? 'Sending…' : 'Send Reset Link'}
                </button>
              </form>

              <button
                onClick={() => { setMode('login'); setError(''); setSuccess('') }}
                className="w-full text-center text-sm text-gray-500 hover:text-gray-700"
              >
                ← Back to Sign In
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
