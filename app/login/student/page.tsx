// app/login/student/page.tsx
'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

const supabase = createClient()

export default function StudentLoginPage() {
  const router = useRouter()
  const { config } = useGlobalConfig()

  const instituteName  = config?.name                  ?? 'Institute'
  const logoUrl        = config?.logo_url               ?? null
  const loginMessage   = config?.student_login_message  ?? null
  const color          = config?.primary_color          ?? '#01696f'
  const secondary      = config?.secondary_color        ?? '#059669'

  // Feature flags — filter what highlights to show
  const showAttendance    = config?.feature_attendance    ?? true
  const showExams         = config?.feature_exams         ?? true
  const showTimetable     = config?.feature_timetable     ?? true
  const showFees          = config?.feature_fees          ?? true
  const showResources     = config?.feature_resources     ?? true

  const ALL_HIGHLIGHTS = [
    { show: showAttendance, icon: '📅', text: 'Check your attendance anytime' },
    { show: showExams,      icon: '📝', text: 'View your exam results & marks' },
    { show: showTimetable,  icon: '🗓️', text: 'See your batch timetable' },
    { show: showFees,       icon: '💳', text: 'Track fee payment status' },
    { show: showResources,  icon: '📚', text: 'Download study resources' },
  ]
  const highlights = ALL_HIGHLIGHTS.filter(h => h.show)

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

    // Step 1: Look up student by student_code (anon policy allows this)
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

    // Step 2: Sign in via Supabase Auth
    const { data: authData, error: authError } =
      await supabase.auth.signInWithPassword({
        email:    studentLookup.login_email,
        password,
      })

    if (authError || !authData.user) {
      setError('Incorrect password. Please try again or contact your institute.')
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

    // Step 3: Verify student row using auth_user_id (matches RLS policy)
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

    if (studentRow.must_change_password) {
      router.push('/dashboard/student/change-password')
      return
    }

    router.push('/dashboard/student')
    router.refresh()
  }

  return (
    <div className="min-h-screen flex">

      {/* ── LEFT: Branded Panel (dynamic color from settings) ── */}
      <div
        className="hidden lg:flex lg:w-1/2 flex-col justify-between p-12 text-white relative overflow-hidden"
        style={{ background: `linear-gradient(135deg, ${color}f0 0%, ${secondary}cc 100%)` }}
      >
        <div className="absolute top-[-80px] right-[-80px] w-[320px] h-[320px] rounded-full bg-white/5 pointer-events-none" />
        <div className="absolute bottom-[-60px] left-[-60px] w-[240px] h-[240px] rounded-full bg-white/5 pointer-events-none" />

        {/* Logo */}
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

        {/* Hero */}
        <div className="relative z-10 space-y-6">
          <h1 className="text-4xl font-bold leading-tight">
            Your academics,<br />
            <span className="opacity-80">at your fingertips.</span>
          </h1>
          <p className="text-white/80 text-lg max-w-xs">
            Track progress, check results, and stay updated — all in one place.
          </p>
          {highlights.length > 0 && (
            <ul className="space-y-3 pt-2">
              {highlights.map((h, i) => (
                <li key={i} className="flex items-center gap-3 text-white/90">
                  <span className="text-xl">{h.icon}</span>
                  <span className="text-sm">{h.text}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <p className="relative z-10 text-white/50 text-xs">
          © {new Date().getFullYear()} {instituteName}. All rights reserved.
        </p>
      </div>

      {/* ── RIGHT: Login Form ── */}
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

          <div>
            <h2 className="text-2xl font-bold text-gray-900">Student Sign In</h2>
            {/* loginMessage from Settings → Student Portal tab */}
            <p className="mt-1 text-sm text-gray-500">
              {loginMessage || 'Use the Student ID and password given by your institute.'}
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="studentCode" className="block text-sm font-medium text-gray-700 mb-1">
                Student ID
              </label>
              <input
                id="studentCode"
                type="text"
                autoComplete="username"
                required
                value={studentCode}
                onChange={e => setStudentCode(e.target.value)}
                placeholder="e.g. BC10F001"
                disabled={loading}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm uppercase placeholder:normal-case focus:outline-none focus:ring-2 focus:border-transparent disabled:opacity-50 transition"
                style={{ '--tw-ring-color': color } as React.CSSProperties}
                onFocus={e => (e.target.style.boxShadow = `0 0 0 2px ${color}40`)}
                onBlur={e => (e.target.style.boxShadow = '')}
              />
              <p className="mt-1 text-xs text-gray-400">
                Your Student ID was given to you at the time of admission.
              </p>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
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
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-transparent disabled:opacity-50 transition"
                onFocus={e => (e.target.style.boxShadow = `0 0 0 2px ${color}40`)}
                onBlur={e => (e.target.style.boxShadow = '')}
              />
            </div>

            {error && (
              <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 text-white font-semibold rounded-lg text-sm transition disabled:opacity-60 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-offset-2"
              style={{ background: color }}
              onMouseEnter={e => ((e.target as HTMLElement).style.opacity = '0.9')}
              onMouseLeave={e => ((e.target as HTMLElement).style.opacity = '1')}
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
            Are you an admin?{' '}
            <Link href="/login" className="font-medium hover:underline" style={{ color }}>
              Admin login →
            </Link>
          </p>

          <div className="rounded-lg bg-gray-50 border border-gray-200 px-4 py-3 text-xs text-gray-500 space-y-1">
            <p className="font-medium text-gray-600">Having trouble logging in?</p>
            <p>Your Student ID and initial password were given to you by the institute.</p>
            <p>Contact your admin if you need a password reset.</p>
          </div>
        </div>
      </div>
    </div>
  )
}
