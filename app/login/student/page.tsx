'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

export default function StudentLoginPage() {
  const config = useGlobalConfig()
  const router = useRouter()
  const supabase = createClient()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showPass, setShowPass] = useState(false)

  const accent = config?.secondary_color ?? '#059669'

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const { error: authError } = await supabase.auth.signInWithPassword({ email, password })
    if (authError) {
      setError('Invalid email or password. Please try again.')
      setLoading(false)
      return
    }

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setError('Authentication failed. Please try again.'); setLoading(false); return }

    const { data: student, error: studentError } = await supabase
      .from('students')
      .select('must_change_password, account_status')
      .eq('auth_user_id', user.id)
      .single()

    if (studentError || !student) {
      await supabase.auth.signOut()
      setError('Student record not found. Contact your institute.')
      setLoading(false)
      return
    }

    if (student.account_status === 'SUSPENDED') {
      await supabase.auth.signOut()
      setError('Your account has been suspended. Please contact your institute.')
      setLoading(false)
      return
    }

    router.replace(
      student.must_change_password
        ? '/dashboard/student/change-password'
        : '/dashboard/student'
    )
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Left Panel — Branding */}
      <div
        className="lg:w-1/2 flex flex-col items-center justify-center px-8 py-12 lg:py-0"
        style={{ background: `linear-gradient(135deg, ${accent}ee, ${accent})` }}
      >
        <div className="text-center max-w-sm">
          {config?.logo_url ? (
            <img src={config.logo_url} alt={config.name ?? 'Logo'} className="h-20 w-auto mx-auto mb-6 object-contain" />
          ) : (
            <div className="w-20 h-20 rounded-2xl bg-white/20 flex items-center justify-center mx-auto mb-6">
              <span className="text-3xl">🎓</span>
            </div>
          )}
          <h1 className="text-3xl font-bold text-white mb-2">
            {config?.name ?? 'Student Portal'}
          </h1>
          <p className="text-white/80 text-sm leading-relaxed">
            {config?.student_login_message ?? 'Welcome back! Sign in to access your dashboard, results, timetable, and more.'}
          </p>
          <div className="mt-8 grid grid-cols-3 gap-4">
            {['📅 Attendance', '📝 Results', '💳 Fees'].map(item => (
              <div key={item} className="bg-white/10 rounded-xl p-3 text-white text-xs font-medium text-center">
                {item}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right Panel — Login Form */}
      <div className="lg:w-1/2 flex items-center justify-center p-6 bg-gray-50 min-h-screen lg:min-h-0">
        <div className="w-full max-w-sm">
          <div className="bg-white border border-gray-200 rounded-2xl shadow-sm p-8">
            <div className="mb-6">
              <h2 className="text-xl font-bold text-gray-900">Sign in</h2>
              <p className="text-sm text-gray-500 mt-1">Enter your credentials to continue</p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Email address</label>
                <input
                  type="email" value={email} onChange={e => setEmail(e.target.value)}
                  placeholder="you@example.com" required
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:border-transparent transition"
                  style={{ '--tw-ring-color': accent } as any}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Password</label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'} value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="••••••••" required
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:border-transparent transition pr-10"
                    style={{ '--tw-ring-color': accent } as any}
                  />
                  <button type="button" onClick={() => setShowPass(v => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs">
                    {showPass ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700">
                  ⚠️ {error}
                </div>
              )}

              <button
                type="submit" disabled={loading}
                className="w-full py-2.5 rounded-xl text-white text-sm font-semibold transition disabled:opacity-70 flex items-center justify-center gap-2"
                style={{ backgroundColor: accent }}
              >
                {loading ? (
                  <><span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />Signing in…</>
                ) : 'Sign In'}
              </button>

              <div className="text-center">
                <button type="button" disabled
                  title="Contact your institute admin to reset your password"
                  className="text-xs text-gray-400 cursor-not-allowed">
                  Forgot password? (Contact admin)
                </button>
              </div>
            </form>
          </div>

          <p className="text-center text-xs text-gray-400 mt-4">
            {config?.name ?? 'Bansal Classes'} · Student Portal
          </p>
        </div>
      </div>
    </div>
  )
}
