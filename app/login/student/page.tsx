// app/login/student/page.tsx
'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

const supabase = createClient()

const STUDENT_HIGHLIGHTS = [
  { icon: '📅', text: 'Check your attendance anytime' },
  { icon: '📝', text: 'View your exam results & marks' },
  { icon: '🗓️', text: 'See your batch timetable' },
  { icon: '💳', text: 'Track fee payment status' },
  { icon: '📚', text: 'Download study resources' },
]

export default function StudentLoginPage() {
  const router = useRouter()
  const { config } = useGlobalConfig()
  const instituteName = config?.name ?? 'Bansal Classes'
  const logoUrl       = config?.logo_url ?? null

  const [studentCode, setStudentCode] = useState('')
  const [password, setPassword]       = useState('')
  const [error, setError]             = useState('')
  const [loading, setLoading]         = useState(false)
  const [mounted, setMounted]         = useState(false)

  useEffect(() => { setMounted(true) }, [])

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')

    const code = studentCode.trim().toUpperCase()

    // Step 1: Look up student by student_code to get their login_email
    // This query uses the service-level anon key — students table has
    // a public read policy restricted by auth_user_id, but for the
    // login_email lookup we use a dedicated RPC or a select on login_email.
    // Since the student is not yet logged in, we use the anon role.
    // The students table allows reading login_email by student_code
    // via the policy below (added in migration).
    const { data: studentLookup, error: lookupError } = await supabase
      .from('students')
      .select('id, login_email, account_status, is_login_enabled')
      .eq('student_code', code)
      .maybeSingle()

    if (lookupError || !studentLookup) {
      setError('Student ID not found. Check your ID or contact your institute.')
      setLoading(false)
      return
    }

    if (!studentLookup.login_email) {
      setError('Your account is not set up for login yet. Contact your institute.')
      setLoading(false)
      return
    }

    if (!studentLookup.is_login_enabled) {
      setError('Login is disabled for your account. Contact your institute.')
      setLoading(false)
      return
    }

    if (studentLookup.account_status === 'SUSPENDED') {
      setError('Your account has been suspended. Contact your institute.')
      setLoading(false)
      return
    }

    // Step 2: Sign in using the login_email (stored in students table)
    const { data: authData, error: authError } =
      await supabase.auth.signInWithPassword({
        email:    studentLookup.login_email,
        password,
      })

    if (authError || !authData.user) {
      // Give a friendly message — don't expose internal email
      setError('Incorrect password. Please try again or contact your institute.')
      setLoading(false)
      return
    }

    // Step 3: Wait for session to commit, then verify the student row
    await new Promise(res => setTimeout(res, 300))
    const { data: { session } } = await supabase.auth.getSession()

    if (!session) {
      setError('Session could not be established. Please try again.')
      await supabase.auth.signOut()
      setLoading(false)
      return
    }

    // Step 4: Re-fetch student row using the now-authenticated session
    const { data: studentRow, error: studentError } = await supabase
      .from('students')
      .select('id, account_status, must_change_password')
      .eq('auth_user_id', session.user.id)
      .maybeSingle()

    if (studentError || !studentRow) {
      setError('No student account linked to this login. Contact your institute.')
      await supabase.auth.signOut()
      setLoading(false)
      return
    }

    if (studentRow.account_status === 'SUSPENDED') {
      setError('Your account has been suspended. Contact your institute.')
      await supabase.auth.signOut()
      setLoading(false)
      return
    }

    // Step 5: Redirect — if must_change_password send to change-password first
    if (studentRow.must_change_password) {
      router.push('/dashboard/student/change-password')
      return
    }

    router.push('/dashboard/student')
    router.refresh()
  }

  return (
    <div className="min-h-screen flex">

      {/* ── LEFT: Branded Panel ── */}
      <div className="hidden lg:flex lg:w-1/2 flex-col justify-between p-12
                      bg-gradient-to-br from-emerald-900 via-teal-800 to-cyan-900
                      text-white relative overflow-hidden">

        <div className="absolute top-[-80px] right-[-80px] w-[320px] h-[320px]
                        rounded-full bg-white/5 pointer-events-none" />
        <div className="absolute bottom-[-60px] left-[-60px] w-[240px] h-[240px]
                        rounded-full bg-white/5 pointer-events-none" />

        {/* Logo */}
        <div className="relative z-10 flex items-center gap-3">
          {logoUrl ? (
            <img src={logoUrl} alt={instituteName}
                 className="h-12 w-auto object-contain" />
          ) : (
            <div className="h-12 w-12 rounded-xl bg-white/20 flex items-center
                            justify-center text-2xl font-bold">
              {instituteName.charAt(0)}
            </div>
          )}
          <span className="text-xl font-semibold">{instituteName}</span>
        </div>

        {/* Hero */}
        <div className="relative z-10 space-y-6">
          <h1 className="text-4xl font-bold leading-tight">
            Your academics,<br />
            <span className="text-emerald-300">at your fingertips.</span>
          </h1>
          <p className="text-emerald-200 text-lg max-w-xs">
            Track progress, check results, and stay updated — all in one place.
          </p>
          <ul className="space-y-3 pt-2">
            {STUDENT_HIGHLIGHTS.map((h, i) => (
              <li key={i} className="flex items-center gap-3 text-emerald-100">
                <span className="text-xl">{h.icon}</span>
                <span className="text-sm">{h.text}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative z-10 text-emerald-300 text-xs">
          © {new Date().getFullYear()} {instituteName}. All rights reserved.
        </p>
      </div>

      {/* ── RIGHT: Login Form ── */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 bg-white">
        <div className="w-full max-w-sm space-y-8"
             style={{ opacity: mounted ? 1 : 0, transition: 'opacity 0.4s ease' }}>

          {/* Mobile logo */}
          <div className="lg:hidden text-center">
            {logoUrl && (
              <img src={logoUrl} alt={instituteName}
                   className="h-10 mx-auto mb-2 object-contain" />
            )}
            <p className="text-gray-500 text-sm">{instituteName}</p>
          </div>

          <div>
            <h2 className="text-2xl font-bold text-gray-900">Student Sign In</h2>
            <p className="mt-1 text-sm text-gray-500">
              Use the Student ID and password given by your institute.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="studentCode"
                     className="block text-sm font-medium text-gray-700 mb-1">
                Student ID
              </label>
              <input
                id="studentCode"
                type="text"
                autoComplete="username"
                required
                value={studentCode}
                onChange={e => setStudentCode(e.target.value)}
                placeholder="e.g. B10F001"
                disabled={loading}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
                           uppercase placeholder:normal-case
                           focus:outline-none focus:ring-2 focus:ring-emerald-500
                           focus:border-transparent disabled:opacity-50 transition"
              />
              <p className="mt-1 text-xs text-gray-400">
                Your Student ID was given to you at the time of admission.
              </p>
            </div>

            <div>
              <label htmlFor="password"
                     className="block text-sm font-medium text-gray-700 mb-1">
                Password
              </label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                disabled={loading}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
                           focus:outline-none focus:ring-2 focus:ring-emerald-500
                           focus:border-transparent disabled:opacity-50 transition"
              />
            </div>

            {error && (
              <div className="text-sm text-red-600 bg-red-50 border border-red-200
                              rounded-lg px-3 py-2">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white
                         font-semibold rounded-lg text-sm transition
                         disabled:opacity-60 disabled:cursor-not-allowed
                         focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10"
                            stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor"
                          d="M4 12a8 8 0 018-8v8H4z" />
                  </svg>
                  Signing in…
                </span>
              ) : 'Sign In'}
            </button>
          </form>

          <p className="text-center text-sm text-gray-500">
            Are you an admin?{' '}
            <Link href="/login"
                  className="text-emerald-700 hover:underline font-medium">
              Admin login →
            </Link>
          </p>

          <div className="rounded-lg bg-gray-50 border border-gray-200 px-4 py-3
                          text-xs text-gray-500 space-y-1">
            <p className="font-medium text-gray-600">Having trouble logging in?</p>
            <p>Your Student ID and initial password were given to you by the institute.</p>
            <p>Contact your admin if you need a password reset.</p>
          </div>
        </div>
      </div>
    </div>
  )
}
