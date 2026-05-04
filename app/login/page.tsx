'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type TenantBranding = {
  name: string
  logo_url: string | null
  primary_color: string | null
  footer_text: string | null
}

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [branding, setBranding] = useState<TenantBranding | null>(null)

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase
        .from('tenant_settings')
        .select('name, logo_url, primary_color, footer_text')
        .single()
      if (data) setBranding(data as TenantBranding)
    }
    load()
  }, [])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    const { data, error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })

    if (authError || !data.session) {
      setError('Invalid email or password. Please try again.')
      setLoading(false)
      return
    }

    // Fetch user role to determine redirect
    const { data: userData } = await supabase
      .from('users')
      .select('role, force_password_reset')
      .eq('auth_user_id', data.session.user.id)
      .single()

    setLoading(false)

    if (!userData) {
      setError('Account not configured. Contact your administrator.')
      return
    }

    if (userData.force_password_reset) {
      router.replace('/dashboard/student/change-password')
      return
    }

    switch (userData.role) {
      case 'admin':
      case 'faculty':
        router.replace('/dashboard/admin')
        break
      case 'accountant':
        router.replace('/dashboard/admin/fees')
        break
      case 'student':
      default:
        router.replace('/dashboard/student')
        break
    }
  }

  const instituteName = branding?.name ?? 'Bansal Classes'

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4">
      <div className="w-full max-w-sm">

        {/* Logo / name */}
        <div className="text-center mb-8">
          {branding?.logo_url ? (
            <img
              src={branding.logo_url}
              alt={instituteName}
              className="h-16 object-contain mx-auto mb-3"
            />
          ) : (
            <div className="w-14 h-14 rounded-2xl bg-teal-600 flex items-center justify-center mx-auto mb-3">
              <span className="text-white text-2xl font-bold">
                {instituteName.charAt(0)}
              </span>
            </div>
          )}
          <h1 className="text-xl font-bold text-gray-800">{instituteName}</h1>
          <p className="text-sm text-gray-500 mt-1">Student & Admin Portal</p>
        </div>

        {/* Form */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
          {error && (
            <p className="mb-4 text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">
              {error}
            </p>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="you@email.com"
                required
                autoComplete="email"
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
                autoComplete="current-password"
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-teal-600 text-white py-2.5 rounded-lg font-semibold hover:bg-teal-700 disabled:opacity-50 transition mt-1"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-gray-400 mt-6">
          {branding?.footer_text ?? `© ${new Date().getFullYear()} ${instituteName}`}
        </p>
      </div>
    </div>
  )
}