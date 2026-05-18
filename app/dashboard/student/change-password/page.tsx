'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

export default function ChangePasswordPage() {
  const { config } = useGlobalConfig()
  const accent = config?.secondary_color ?? '#059669'

  const [current,  setCurrent]  = useState('')
  const [newPass,  setNewPass]  = useState('')
  const [confirm,  setConfirm]  = useState('')
  const [loading,  setLoading]  = useState(false)
  const [message,  setMessage]  = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setMessage(null)

    if (newPass !== confirm) {
      setMessage({ type: 'error', text: 'New passwords do not match.' })
      return
    }
    if (newPass.length < 8) {
      setMessage({ type: 'error', text: 'Password must be at least 8 characters.' })
      return
    }

    setLoading(true)
    try {
      const supabase = createClient()
      // Re-authenticate with current password first
      const { data: { user } } = await supabase.auth.getUser()
      if (!user?.email) throw new Error('Not authenticated')

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: current,
      })
      if (signInError) throw new Error('Current password is incorrect.')

      // Now update to new password
      const { error: updateError } = await supabase.auth.updateUser({ password: newPass })
      if (updateError) throw updateError

      // Clear force_password_reset flag on student record
      await fetch('/api/student/clear-password-reset', { method: 'POST' })

      setMessage({ type: 'success', text: 'Password changed successfully!' })
      setCurrent(''); setNewPass(''); setConfirm('')
    } catch (err) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Failed to change password.' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-md mx-auto">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-gray-900">Change Password</h1>
        <p className="text-sm text-gray-500 mt-1">Update your account password below.</p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-gray-200 rounded-2xl p-6 space-y-4">
        {([
          { label: 'Current Password', value: current, setter: setCurrent },
          { label: 'New Password',     value: newPass, setter: setNewPass },
          { label: 'Confirm New Password', value: confirm, setter: setConfirm },
        ] as const).map(({ label, value, setter }) => (
          <div key={label}>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">{label}</label>
            <input
              type="password"
              value={value}
              onChange={e => setter(e.target.value)}
              required
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2"
              style={{ '--tw-ring-color': accent } as React.CSSProperties}
            />
          </div>
        ))}

        {message && (
          <div className={`text-sm px-4 py-3 rounded-xl ${
            message.type === 'success'
              ? 'bg-green-50 text-green-700 border border-green-200'
              : 'bg-red-50 text-red-700 border border-red-200'
          }`}>
            {message.text}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 rounded-xl text-sm font-semibold text-white transition disabled:opacity-50"
          style={{ background: accent }}
        >
          {loading ? 'Updating…' : 'Update Password'}
        </button>
      </form>
    </div>
  )
}
