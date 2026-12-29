'use client'

import { useState } from 'react'

/** Used by students and admins. `temporary`: they still have the password from their email. */
export default function ChangePasswordForm({ accent, temporary, opens, next }: {
  accent: string; temporary: boolean; opens: string; next: string
}) {
  const [current,  setCurrent]  = useState('')
  const [newPass,  setNewPass]  = useState('')
  const [confirm,  setConfirm]  = useState('')
  const [loading,  setLoading]  = useState(false)
  const [message,  setMessage]  = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setMessage(null)
    if (newPass !== confirm) return setMessage({ type: 'error', text: 'New passwords do not match.' })
    if (newPass.length < 8) return setMessage({ type: 'error', text: 'Password must be at least 8 characters.' })

    setLoading(true)
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ current, password: newPass }),
      })
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error)
      setMessage({ type: 'success', text: 'Password changed successfully! Redirecting...' })
      // A full page load, so nothing still believes the old password is in place
      setTimeout(() => { window.location.href = next }, 1000)
    } catch (err) {
      setMessage({ type: 'error', text: err instanceof Error && err.message ? err.message : 'Failed to change password.' })
      setLoading(false)
    }
  }

  return (
    <div className="w-full max-w-md mx-auto">
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-bold text-gray-900">{temporary ? 'Choose your own password' : 'Change password'}</h1>
        <p className="text-sm text-gray-500 mt-2">{temporary
          ? `You signed in with a temporary password. Choose your own to open ${opens}.`
          : 'Enter your current password, then your new one.'}</p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-4">
        {([
          { label: temporary ? 'Temporary Password (from your email)' : 'Current Password', value: current, setter: setCurrent, auto: 'current-password' },
          { label: 'New Password',         value: newPass, setter: setNewPass, auto: 'new-password' },
          { label: 'Confirm New Password', value: confirm, setter: setConfirm, auto: 'new-password' },
        ] as const).map(({ label, value, setter, auto }) => (
          <label key={label} className="block text-sm font-medium text-gray-700">
            {label}
            <input
              type="password" autoComplete={auto} value={value} onChange={e => setter(e.target.value)} required
              className="mt-1.5 w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2"
              style={{ '--tw-ring-color': accent } as React.CSSProperties}
            />
          </label>
        ))}

        {message && (
          <div role="alert" className={`text-sm px-4 py-3 rounded-xl border ${message.type === 'success'
            ? 'bg-green-50 text-green-700 border-green-200' : 'bg-red-50 text-red-700 border-red-200'}`}>
            {message.text}
          </div>
        )}

        <button type="submit" disabled={loading} style={{ background: accent }}
          className="w-full py-3 mt-2 rounded-xl text-sm font-semibold text-white transition disabled:opacity-50">
          {loading ? 'Saving…' : 'Save password'}
        </button>
      </form>
    </div>
  )
}
