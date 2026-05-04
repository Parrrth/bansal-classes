'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

export default function ChangePasswordPage() {
  const router = useRouter()
  const [newPassword, setNewPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newPassword.length < 6) { setMessage('Password must be at least 6 characters.'); return }
    if (newPassword !== confirm) { setMessage('Passwords do not match.'); return }

    setSaving(true)
    setMessage('')

    const { error: authError } = await supabase.auth.updateUser({ password: newPassword })
    if (authError) { setMessage(authError.message); setSaving(false); return }

    const sessionRes = await supabase.auth.getSession()
    const userId = sessionRes.data.session?.user.id

    if (userId) {
      await supabase
        .from('users')
        .update({
          force_password_reset: false,
          is_temp_password: false,
          password_reset_at: new Date().toISOString(),
        })
        .eq('auth_user_id', userId)
    }

    setSaving(false)
    setMessage('Password updated! Redirecting to dashboard...')
    setTimeout(() => router.push('/dashboard/student'), 1500)
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg p-8">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold text-gray-800">Set New Password</h1>
          <p className="text-sm text-gray-500 mt-1">
            You are using a temporary password. Please set a new one to continue.
          </p>
        </div>

        {message && (
          <p className={`mb-4 text-sm px-4 py-2 rounded-lg text-center ${message.includes('updated') ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'}`}>
            {message}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">New Password</label>
            <input
              type="password"
              value={newPassword}
              onChange={e => setNewPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Confirm Password</label>
            <input
              type="password"
              value={confirm}
              onChange={e => setConfirm(e.target.value)}
              placeholder="Repeat new password"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full bg-teal-600 text-white py-2.5 rounded-lg font-medium hover:bg-teal-700 disabled:opacity-50 transition mt-2"
          >
            {saving ? 'Saving...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  )
}
