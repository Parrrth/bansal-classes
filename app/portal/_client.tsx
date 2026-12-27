'use client'
// app/portal/_client.tsx
// Premium split-screen login — brand panel left, form right (desktop)
// Mobile: centered card with logo

import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Eye, EyeOff, AlertCircle, Loader2, GraduationCap, ShieldCheck } from 'lucide-react'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

type Tab = 'student' | 'admin'

const ERROR_MESSAGES: Record<string, string> = {
  account_inactive: 'Your account has been deactivated. Contact the institute.',
  access_denied: 'Your admin account has been suspended.',
  suspended: 'Your account has been suspended. Contact the institute.',
  auth_callback_failed: 'Authentication failed. Please try again.',
}

const API_ERROR_MESSAGES: Record<string, string> = {
  no_admin_account: 'No admin account found for this email. If you are a student, use the Student tab.',
  no_student_account: 'No student account found for this email. If you are an admin, use the Admin tab.',
  account_suspended: 'Your admin account has been suspended. Contact the platform administrator.',
  account_inactive: 'Your account is inactive. Please contact the institute.',
}

function PortalForm({ signedInAs }: { signedInAs: Tab | null }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { config } = useGlobalConfig()

  const accent = config?.primary_color ?? '#0f766e'
  const instituteName = config?.name ?? 'Bansal Classes'
  const tagline = config?.tagline ?? 'Complete Institute Management'
  const logoUrl = config?.logo_url ?? null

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
        const msg = API_ERROR_MESSAGES[result.error] ?? result.message ?? 'Could not verify your account. Please try again.'
        setError(msg)
        setLoading(false)
        return
      }
      router.replace(result.redirectTo)
    } catch (err) {
      setError('Something went wrong. Please try again.')
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex bg-white page-bg">

      {/* ── Left brand panel (desktop only) ──────────────── */}
      <div
        className="hidden lg:flex lg:w-[44%] xl:w-[40%] flex-col justify-between p-12 relative overflow-hidden"
        style={{ background: `linear-gradient(160deg, ${accent}f5 0%, ${accent}cc 100%)` }}
      >
        {/* Subtle dot grid */}
        <div
          className="absolute inset-0 opacity-[0.12] pointer-events-none"
          style={{
            backgroundImage: `radial-gradient(circle, rgba(255,255,255,0.6) 1px, transparent 1px)`,
            backgroundSize: '28px 28px',
          }}
        />

        {/* Top: logo + name */}
        <div className="relative z-10">
          {logoUrl ? (
            <img src={logoUrl} alt={instituteName} className="h-12 w-auto object-contain" />
          ) : (
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center text-white font-bold text-xl shadow-lg"
              style={{ background: 'rgba(255,255,255,0.2)', backdropFilter: 'blur(4px)' }}
            >
              {instituteName.charAt(0)}
            </div>
          )}
          <h1 className="mt-6 text-3xl font-bold text-white leading-tight tracking-tight">
            {instituteName}
          </h1>
          <p className="mt-2 text-white/70 text-base leading-relaxed">
            {tagline}
          </p>
        </div>

        {/* Middle: feature list */}
        <div className="relative z-10 space-y-3">
          {[
            'Attendance & exam tracking',
            'Fee management & receipts',
            'Timetable & study resources',
            'Student & admin portals',
          ].map(feat => (
            <div key={feat} className="flex items-center gap-3">
              <div className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
                <svg className="w-3 h-3 text-white" viewBox="0 0 12 12" fill="none">
                  <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <span className="text-sm text-white/80 font-medium">{feat}</span>
            </div>
          ))}
        </div>

        {/* Bottom: copyright */}
        <p className="relative z-10 text-white/40 text-xs">
          © {new Date().getFullYear()} {instituteName}
        </p>
      </div>

      {/* ── Right form panel ──────────────────────────────── */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 lg:py-0">

        {/* Mobile logo */}
        <div className="lg:hidden mb-8 text-center">
          {logoUrl ? (
            <img src={logoUrl} alt={instituteName} className="h-12 w-auto object-contain mx-auto mb-3" />
          ) : (
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center text-white font-bold text-xl mx-auto mb-3"
              style={{ background: accent }}
            >
              {instituteName.charAt(0)}
            </div>
          )}
          <h1 className="text-lg font-bold text-gray-900">{instituteName}</h1>
          <p className="text-sm text-gray-400 mt-0.5">{tagline}</p>
        </div>

        <div className="w-full max-w-[360px]">

          {/* Tab selector */}
          <div className="flex gap-1 p-1 bg-gray-100 rounded-xl mb-7">
            {(['student', 'admin'] as Tab[]).map(t => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-semibold transition-all ${
                  tab === t
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {t === 'student'
                  ? <GraduationCap size={14} strokeWidth={2} />
                  : <ShieldCheck size={14} strokeWidth={2} />
                }
                {t === 'student' ? 'Student' : 'Admin'}
              </button>
            ))}
          </div>

          <h2 className="text-xl font-bold text-gray-900 mb-1">
            {tab === 'student' ? 'Student login' : 'Admin login'}
          </h2>
          <p className="text-sm text-gray-400 mb-6">
            {tab === 'student'
              ? 'Access your portal to view attendance, exams and fees.'
              : 'Sign in to manage your institute.'}
          </p>

          {signedInAs && (
            <div className="bg-amber-50 border border-amber-200 text-amber-900 text-sm rounded-xl px-4 py-3 mb-5">
              You are already signed in as {signedInAs === 'admin' ? 'an admin' : 'a student'} in this browser.
              Signing in here will replace that login.{' '}
              <Link href={`/dashboard/${signedInAs}`} className="font-semibold underline">
                Back to {signedInAs} dashboard
              </Link>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2.5 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3 mb-5">
              <AlertCircle size={16} className="mt-0.5 shrink-0" strokeWidth={2} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="email" className="block text-sm font-medium text-gray-700">
                {tab === 'admin' ? 'Admin email' : 'Student email'}
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder={tab === 'admin' ? 'admin@institute.com' : 'student@institute.com'}
                className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:border-transparent placeholder:text-gray-300 transition bg-white"
                style={{ '--tw-ring-color': accent } as React.CSSProperties}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="password" className="block text-sm font-medium text-gray-700">Password</label>
                {tab === 'student' && (
                  <a href="/reset-password/request" className="text-xs font-medium hover:underline transition" style={{ color: accent }}>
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
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 pr-10 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:border-transparent placeholder:text-gray-400 transition bg-white"
                  style={{ '--tw-ring-color': accent } as React.CSSProperties}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword
                    ? <EyeOff size={16} strokeWidth={1.75} />
                    : <Eye size={16} strokeWidth={1.75} />
                  }
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 text-white text-sm font-semibold rounded-xl transition-all hover:opacity-90 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-1"
              style={{ background: accent }}
            >
              {loading ? (
                <><Loader2 size={16} className="animate-spin" /> Signing in…</>
              ) : (
                `Sign in as ${tab === 'student' ? 'Student' : 'Admin'}`
              )}
            </button>
          </form>

          {tab === 'student' && config?.student_login_message?.trim() && (
            <p className="mt-5 px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 text-sm text-gray-600 text-center whitespace-pre-line">
              {config.student_login_message}
            </p>
          )}

          {tab === 'student' && selfRegisterEnabled && (
            <p className="text-center text-sm text-gray-500 mt-5">
              New student?{' '}
              <Link href="/register" className="font-semibold hover:underline transition" style={{ color: accent }}>
                Register here
              </Link>
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

export default function PortalPageClient({ signedInAs }: { signedInAs: Tab | null }) {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-t-transparent rounded-full animate-spin" style={{ borderColor: '#0f766e' }} />
      </div>
    }>
      <PortalForm signedInAs={signedInAs} />
    </Suspense>
  )
}
