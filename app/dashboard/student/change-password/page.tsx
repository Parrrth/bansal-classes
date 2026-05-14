'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useStudent } from '@/context/StudentContext'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

export default function ChangePasswordPage() {
  const student = useStudent()
  const config  = useGlobalConfig()             // returns config object directly
  const accent  = config?.secondary_color ?? '#059669'
  const router  = useRouter()

  const [form, setForm]         = useState({ current: '', newPass: '', confirm: '' })
  const [loading, setLoading]   = useState(false)
  const [message, setMessage]   = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew,     setShowNew]     = useState(false)

  const isFirstLogin = student?.must_change_password === true

  function setF(field: string, value: string) {
    setForm(prev => ({ ...prev, [field]: value }))
    setMessage(null)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    if (form.newPass.length < 8) {
      setMessage({ type: 'error', text: 'New password must be at least 8 characters.' })
      return
    }
    if (form.newPass !== form.confirm) {
      setMessage({ type: 'error', text: 'Passwords do not match.' })
      return
    }
    // Prevent using Student ID as new password (same as default)
    if (student?.student_code && form.newPass.toUpperCase() === student.student_code.toUpperCase()) {
      setMessage({ type: 'error', text: 'Please choose a different password from your Student ID.' })
      return
    }

    setLoading(true)
    setMessage(null)

    const supabase = createClient()

    // Verify current session
    const { data: { user } } = await supabase.auth.getUser()
    if (!user?.email) {
      setMessage({ type: 'error', text: 'Session expired. Please log in again.' })
      setLoading(false)
      return
    }

    // Re-authenticate with current password to verify
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email:    user.email,   // this is the synthetic bansal.internal email
      password: form.current,
    })
    if (signInError) {
      setMessage({ type: 'error', text: 'Current password is incorrect.' })
      setLoading(false)
      return
    }

    // Update password
    const { error: updateError } = await supabase.auth.updateUser({ password: form.newPass })
    if (updateError) {
      setMessage({ type: 'error', text: updateError.message })
      setLoading(false)
      return
    }

    // Mark must_change_password = false on students row
    await supabase
      .from('students')
      .update({
        must_change_password: false,
        is_temp_password:     false,
        force_password_reset: false,
      })
      .eq('auth_user_id', user.id)

    setMessage({ type: 'success', text: 'Password changed! Please log in with your new password…' })
    setForm({ current: '', newPass: '', confirm: '' })
    setLoading(false)

    // IMPORTANT: After updateUser(), Supabase invalidates all sessions server-side.
    // We must explicitly sign out to clear the stale browser cookie, otherwise the
    // next login attempt fails with a "network error" due to a broken session state.
    setTimeout(async () => {
      await supabase.auth.signOut()
      router.replace('/student/login')
    }, 1500)
  }

  const strength = getPasswordStrength(form.newPass)

  return (
    <div className="max-w-md mx-auto space-y-5">

      {/* First-login banner */}
      {isFirstLogin && (
        <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
          <span className="text-lg flex-shrink-0">🔐</span>
          <div>
            <p className="text-sm font-semibold text-amber-800">Action required</p>
            <p className="text-xs text-amber-700 mt-0.5">
              Your default password is your Student ID. Set a new password to continue.
            </p>
          </div>
        </div>
      )}

      <div>
        <h1 className="text-xl font-bold text-gray-900">Change Password</h1>
        <p className="text-sm text-gray-500 mt-0.5">Update your account password</p>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <form onSubmit={handleSubmit} className="p-6 space-y-5">

          {/* Current password */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Current Password</label>
            <p className="text-xs text-gray-400 mb-1.5">First-time users: enter your Student ID as current password</p>
            <div className="relative">
              <input
                type={showCurrent ? 'text' : 'password'}
                value={form.current}
                onChange={e => setF('current', e.target.value)}
                placeholder="Enter current password"
                className={inputCls}
                required
                autoComplete="current-password"
              />
              <button type="button" onClick={() => setShowCurrent(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs">
                {showCurrent ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          {/* New password */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">New Password</label>
            <div className="relative">
              <input
                type={showNew ? 'text' : 'password'}
                value={form.newPass}
                onChange={e => setF('newPass', e.target.value)}
                placeholder="Min. 8 characters"
                className={inputCls}
                required
                autoComplete="new-password"
              />
              <button type="button" onClick={() => setShowNew(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs">
                {showNew ? 'Hide' : 'Show'}
              </button>
            </div>
            {form.newPass.length > 0 && (
              <div className="mt-2 space-y-1">
                <div className="flex gap-1">
                  {[1, 2, 3, 4].map(i => (
                    <div key={i}
                      className={`h-1 flex-1 rounded-full transition-all duration-300 ${
                        i <= strength.score ? strength.color : 'bg-gray-200'
                      }`} />
                  ))}
                </div>
                <p className={`text-xs font-medium ${strength.textColor}`}>{strength.label}</p>
              </div>
            )}
          </div>

          {/* Confirm */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Confirm New Password</label>
            <input
              type="password"
              value={form.confirm}
              onChange={e => setF('confirm', e.target.value)}
              placeholder="Re-enter new password"
              className={`${inputCls} ${
                form.confirm && form.confirm !== form.newPass ? 'border-red-300 focus:ring-red-300' : ''
              }`}
              required
              autoComplete="new-password"
            />
            {form.confirm && form.confirm !== form.newPass && (
              <p className="text-xs text-red-600 mt-1">Passwords do not match</p>
            )}
          </div>

          {/* Message */}
          {message && (
            <div className={`px-4 py-3 rounded-lg text-sm border ${
              message.type === 'success'
                ? 'bg-green-50 text-green-700 border-green-100'
                : 'bg-red-50 text-red-700 border-red-100'
            }`}>
              {message.type === 'success' ? '✓ ' : '⚠ '}{message.text}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 text-white text-sm font-semibold rounded-lg transition disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            style={{ background: accent }}
          >
            {loading ? (
              <>
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                </svg>
                Updating…
              </>
            ) : 'Update Password'}
          </button>
        </form>

        <div className="px-6 py-4 bg-gray-50 border-t border-gray-100">
          <p className="text-xs font-medium text-gray-600 mb-2">Password tips</p>
          <ul className="space-y-1 text-xs text-gray-500">
            <li>• At least 8 characters long</li>
            <li>• Mix uppercase, lowercase, numbers and symbols</li>
            <li>• Don&apos;t reuse your Student ID as password</li>
          </ul>
        </div>
      </div>
    </div>
  )
}

const inputCls = `w-full px-3 py-2 pr-14 border border-gray-300 rounded-lg text-sm
                  focus:outline-none focus:ring-2 focus:border-transparent
                  transition bg-white`

function getPasswordStrength(password: string) {
  let score = 0
  if (password.length >= 8) score++
  if (/[A-Z]/.test(password)) score++
  if (/[0-9]/.test(password)) score++
  if (/[^A-Za-z0-9]/.test(password)) score++
  const levels = [
    { label: 'Weak',   color: 'bg-red-400',   textColor: 'text-red-600' },
    { label: 'Fair',   color: 'bg-amber-400',  textColor: 'text-amber-600' },
    { label: 'Good',   color: 'bg-yellow-400', textColor: 'text-yellow-600' },
    { label: 'Strong', color: 'bg-green-500',  textColor: 'text-green-600' },
  ]
  return { score, ...levels[Math.max(0, score - 1)] }
}
