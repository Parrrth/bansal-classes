// app/portal/page.tsx
'use client'

import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

const supabase = createClient()

type Tab  = 'student' | 'admin'
type Mode = 'login'   | 'forgot'

const STUDENT_FEATURES = [
  { icon: '📅', text: 'Attendance records & monthly reports' },
  { icon: '📝', text: 'Exam results & performance trends' },
  { icon: '💳', text: 'Fee history & payment status' },
  { icon: '📢', text: 'Live announcements & timetable' },
]

const ADMIN_FEATURES = [
  { icon: '📊', text: 'Full attendance & exam tracking' },
  { icon: '💰', text: 'Fee management & payment history' },
  { icon: '📢', text: 'Announcements, timetable & resources' },
  { icon: '🎓', text: 'Manage students, batches & results' },
]

function Spinner() {
  return (
    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
    </svg>
  )
}

function PortalInner() {
  const router       = useRouter()
  const searchParams = useSearchParams()
  const { config }   = useGlobalConfig()

  const instituteName = config?.name         ?? 'Institute'
  const logoUrl       = config?.logo_url     ?? null
  const accent        = config?.primary_color ?? '#01696f'

  const initialTab = (searchParams.get('tab') === 'admin' ? 'admin' : 'student') as Tab

  const [tab,     setTab]     = useState<Tab>(initialTab)
  const [mode,    setMode]    = useState<Mode>('login')
  const [mounted, setMounted] = useState(false)

  // Student form
  const [studentCode, setStudentCode] = useState('')
  const [stuPassword, setStuPassword] = useState('')
  const [showStuPass, setShowStuPass] = useState(false)

  // Admin form
  const [adminEmail,    setAdminEmail]    = useState('')
  const [adminPassword, setAdminPassword] = useState('')
  const [showAdminPass, setShowAdminPass] = useState(false)
  const [forgotEmail,   setForgotEmail]   = useState('')

  // Status
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => { setMounted(true) }, [])

  function switchTab(t: Tab) {
    setTab(t)
    setMode('login')
    setError('')
    setSuccess('')
  }

  // ── Student login ──────────────────────────────────────────────
  async function handleStudentLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')

    // Step 1: resolve student login email from student_code
    let loginEmail: string
    try {
      const res  = await fetch('/api/auth/student-login', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ studentCode: studentCode.trim().toUpperCase() }),
      })
      const json = await res.json()
      if (!res.ok || !json.loginEmail) {
        setError(json.error ?? 'Invalid Student ID. Please check and try again.')
        setLoading(false)
        return
      }
      loginEmail = json.loginEmail
    } catch {
      setError('Network error. Please check your connection.')
      setLoading(false)
      return
    }

    // Step 2: Supabase auth
    const { data: authData, error: authError } =
      await supabase.auth.signInWithPassword({ email: loginEmail, password: stuPassword })

    if (authError || !authData.user) {
      setError('Invalid Student ID or password. Please try again.')
      setLoading(false)
      return
    }

    // Step 3: Check student account status
    const { data: studentRow } = await supabase
      .from('students')
      .select('account_status, is_login_enabled, must_change_password')
      .eq('auth_user_id', authData.user.id)
      .maybeSingle()

    if (!studentRow) {
      setError('No student account found. Please contact your institute.')
      await supabase.auth.signOut()
      setLoading(false)
      return
    }

    if (studentRow.account_status === 'INACTIVE' || !studentRow.is_login_enabled) {
      setError('Your account is inactive. Please contact your institute admin.')
      await supabase.auth.signOut()
      setLoading(false)
      return
    }

    // Step 4: Redirect (force password change if required)
    if (studentRow.must_change_password) {
      router.replace('/reset-password?reason=first_login')
    } else {
      router.replace('/dashboard/student')
    }
  }

  // ── Admin login ────────────────────────────────────────────────
  async function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')

    // Step 1: Supabase auth
    const { data: authData, error: authError } =
      await supabase.auth.signInWithPassword({ email: adminEmail, password: adminPassword })

    if (authError || !authData.user) {
      setError('Invalid email or password. Please try again.')
      setLoading(false)
      return
    }

    // Step 2: Check admin record + active status + role
    const { data: adminRow, error: adminDbError } = await supabase
      .from('admins')
      .select('id, role, is_active')
      .eq('auth_user_id', authData.user.id)
      .maybeSingle()

    if (adminDbError) {
      setError('Unable to verify admin access. Please try again.')
      await supabase.auth.signOut()
      setLoading(false)
      return
    }

    if (!adminRow) {
      // Signed into Supabase Auth but no admin record — could be a student using admin tab
      setError('No admin account found for this email. Are you a student?')
      await supabase.auth.signOut()
      setLoading(false)
      return
    }

    if (!adminRow.is_active) {
      setError('Your admin account has been suspended. Please contact the platform administrator.')
      await supabase.auth.signOut()
      setLoading(false)
      return
    }

    // Step 3: Redirect to correct dashboard route
    // NOTE: All admin roles land at /dashboard/admin — the layout handles
    // further role-based navigation (superadmin panel, etc.) from within.
    router.replace('/dashboard/admin')
    router.refresh()
  }

  // ── Forgot password ────────────────────────────────────────────
  async function handleForgotPassword(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    setSuccess('')

    const { error } = await supabase.auth.resetPasswordForEmail(forgotEmail, {
      redirectTo: `${window.location.origin}/reset-password`,
    })

    setLoading(false)
    if (error) {
      setError(error.message)
    } else {
      setSuccess('Password reset link sent! Check your email inbox (and spam folder).')
    }
  }

  const panelBg = `linear-gradient(135deg, ${accent}ee 0%, ${accent} 100%)`
  const features = tab === 'student' ? STUDENT_FEATURES : ADMIN_FEATURES

  return (
    <div
      className="min-h-screen flex flex-col lg:flex-row"
      style={{ opacity: mounted ? 1 : 0, transition: 'opacity 0.35s ease' }}
    >
      {/* ── LEFT branded panel ────────────────────────────────── */}
      <div
        className="hidden lg:flex lg:w-5/12 xl:w-1/2 flex-col justify-between p-12 text-white relative overflow-hidden"
        style={{ background: panelBg }}
      >
        <div className="absolute top-[-80px] right-[-80px] w-80 h-80 rounded-full bg-white/5 pointer-events-none" />
        <div className="absolute bottom-[-60px] left-[-60px] w-56 h-56 rounded-full bg-white/5 pointer-events-none" />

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

        <div className="relative z-10 space-y-5">
          <h1 className="text-4xl font-bold leading-tight">
            {tab === 'student' ? (
              <>Welcome back,<br /><span className="text-white/70">Student.</span></>
            ) : (
              <>Manage your institute<br /><span className="text-white/70">with confidence.</span></>
            )}
          </h1>
          <p className="text-white/70 text-base max-w-xs">
            {tab === 'student'
              ? 'Access your dashboard, results, timetable, and more.'
              : 'The complete admin portal for attendance, fees, exams and more.'}
          </p>
          <ul className="space-y-3 pt-1">
            {features.map((f, i) => (
              <li key={i} className="flex items-center gap-3 text-white/80">
                <span className="text-lg">{f.icon}</span>
                <span className="text-sm">{f.text}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative z-10 text-white/40 text-xs">
          © {new Date().getFullYear()} {instituteName}. All rights reserved.
        </p>
      </div>

      {/* ── RIGHT form panel ──────────────────────────────────── */}
      <div className="flex-1 flex flex-col items-center justify-center px-5 py-10 bg-white min-h-screen lg:min-h-0">
        <div className="w-full max-w-sm space-y-6">

          {/* Mobile logo */}
          <div className="lg:hidden text-center">
            {logoUrl ? (
              <img src={logoUrl} alt={instituteName} className="h-10 mx-auto mb-2 object-contain" />
            ) : (
              <div className="h-10 w-10 rounded-xl bg-gray-100 flex items-center justify-center text-xl font-bold mx-auto mb-2">
                {instituteName.charAt(0)}
              </div>
            )}
            <p className="text-gray-500 text-sm font-medium">{instituteName}</p>
          </div>

          {/* Tab switcher */}
          {mode === 'login' && (
            <div className="flex rounded-xl border border-gray-200 p-1 bg-gray-50">
              {(['student', 'admin'] as Tab[]).map(t => (
                <button
                  key={t}
                  onClick={() => switchTab(t)}
                  className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all ${
                    tab === t
                      ? 'bg-white shadow text-gray-900'
                      : 'text-gray-400 hover:text-gray-600'
                  }`}
                >
                  {t === 'student' ? '🎓 Student' : '🛡️ Admin / Staff'}
                </button>
              ))}
            </div>
          )}

          {/* Error / Success banners */}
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

          {/* ── STUDENT LOGIN ── */}
          {tab === 'student' && mode === 'login' && (
            <>
              <div>
                <h2 className="text-2xl font-bold text-gray-900">Student Sign In</h2>
                <p className="mt-1 text-sm text-gray-500">
                  Use your Student ID and password provided by your institute.
                </p>
              </div>

              <form onSubmit={handleStudentLogin} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    Student ID
                  </label>
                  <input
                    type="text"
                    value={studentCode}
                    onChange={e => setStudentCode(e.target.value.toUpperCase())}
                    placeholder="e.g. BC2526001"
                    required
                    autoComplete="username"
                    autoCapitalize="characters"
                    spellCheck={false}
                    disabled={loading}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm font-mono
                               tracking-wider uppercase focus:outline-none focus:ring-2
                               focus:border-transparent disabled:opacity-50 transition"
                    style={{ '--tw-ring-color': accent } as React.CSSProperties}
                  />
                  <p className="text-xs text-gray-400 mt-1">Provided by your institute admin</p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Password</label>
                  <div className="relative">
                    <input
                      type={showStuPass ? 'text' : 'password'}
                      value={stuPassword}
                      onChange={e => setStuPassword(e.target.value)}
                      placeholder="••••••••"
                      required
                      autoComplete="current-password"
                      disabled={loading}
                      className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm pr-16
                                 focus:outline-none focus:ring-2 focus:border-transparent
                                 disabled:opacity-50 transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowStuPass(v => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs font-medium"
                    >
                      {showStuPass ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  <p className="text-xs text-gray-400 mt-1">
                    Default password is your Student ID — change it after first login.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-xl text-white text-sm font-semibold transition
                             disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  style={{ backgroundColor: accent }}
                >
                  {loading ? <><Spinner /> Signing in…</> : 'Sign In'}
                </button>
              </form>

              <p className="text-center text-xs text-gray-400">
                Forgot your password? Contact your institute admin.
              </p>
            </>
          )}

          {/* ── ADMIN LOGIN ── */}
          {tab === 'admin' && mode === 'login' && (
            <>
              <div>
                <h2 className="text-2xl font-bold text-gray-900">Admin Sign In</h2>
                <p className="mt-1 text-sm text-gray-500">
                  Enter your admin credentials to access the management portal.
                </p>
              </div>

              <form onSubmit={handleAdminLogin} className="space-y-4">
                <div>
                  <label htmlFor="admin-email" className="block text-sm font-medium text-gray-700 mb-1">
                    Email
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={adminEmail}
                    onChange={e => setAdminEmail(e.target.value)}
                    placeholder="admin@example.com"
                    disabled={loading}
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm
                               focus:outline-none focus:ring-2 focus:border-transparent
                               disabled:opacity-50 transition"
                    style={{ '--tw-ring-color': accent } as React.CSSProperties}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="admin-password" className="block text-sm font-medium text-gray-700">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => { setMode('forgot'); setError(''); setSuccess('') }}
                      className="text-xs hover:underline"
                      style={{ color: accent }}
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      id="admin-password"
                      type={showAdminPass ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={adminPassword}
                      onChange={e => setAdminPassword(e.target.value)}
                      placeholder="••••••••"
                      disabled={loading}
                      className="w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm pr-16
                                 focus:outline-none focus:ring-2 focus:border-transparent
                                 disabled:opacity-50 transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAdminPass(v => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs font-medium"
                    >
                      {showAdminPass ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 text-white font-semibold rounded-xl text-sm transition
                             disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  style={{ backgroundColor: accent }}
                >
                  {loading ? <><Spinner /> Signing in…</> : 'Sign In'}
                </button>
              </form>
            </>
          )}

          {/* ── FORGOT PASSWORD ── */}
          {tab === 'admin' && mode === 'forgot' && (
            <>
              <div>
                <h2 className="text-2xl font-bold text-gray-900">Reset Admin Password</h2>
                <p className="mt-1 text-sm text-gray-500">
                  Enter your admin email and we&apos;ll send a password reset link.
                </p>
              </div>

              <form onSubmit={handleForgotPassword} className="space-y-4">
                <div>
                  <label htmlFor="forgot-email" className="block text-sm font-medium text-gray-700 mb-1">
                    Email
                  </label>
                  <input
                    id="forgot-email"
                    type="email"
                    required
                    value={forgotEmail}
                    onChange={e => setForgotEmail(e.target.value)}
                    placeholder="admin@example.com"
                    disabled={loading}
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm
                               focus:outline-none focus:ring-2 focus:border-transparent
                               disabled:opacity-50 transition"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 text-white font-semibold rounded-xl text-sm transition
                             disabled:opacity-60 disabled:cursor-not-allowed"
                  style={{ backgroundColor: accent }}
                >
                  {loading ? 'Sending…' : 'Send Reset Link'}
                </button>
              </form>

              <button
                onClick={() => { setMode('login'); setError(''); setSuccess('') }}
                className="w-full text-center text-sm text-gray-500 hover:text-gray-700 transition"
              >
                ← Back to Sign In
              </button>
            </>
          )}

          <p className="text-center text-xs text-gray-400 pt-2">
            {instituteName} · Secure Portal
          </p>
        </div>
      </div>
    </div>
  )
}

export default function PortalPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-gray-300 border-t-gray-700 rounded-full animate-spin" />
      </div>
    }>
      <PortalInner />
    </Suspense>
  )
}
