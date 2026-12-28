'use client'

import { useState } from 'react'
import { useGlobalConfig } from '@/context/GlobalConfigContext'
import { studentAccent } from '@/lib/studentAccent'
import { useStudentContext } from '@/context/StudentContext'

export default function ChangePasswordPage() {
  const { config } = useGlobalConfig()
  const accent = studentAccent(config)
  const { student } = useStudentContext()
  const first = !!student?.must_change_password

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
      const res = await fetch('/api/student/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ current, password: newPass }),
      })
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error)

      setMessage({ type: 'success', text: 'Password changed successfully! Redirecting...' })
      
      // Force a full window reload to clear the StudentContext cache and unlock the UI
      setTimeout(() => {
        window.location.href = '/dashboard/student'
      }, 1000)

    } catch (err) {
      setMessage({ type: 'error', text: err instanceof Error && err.message ? err.message : 'Failed to change password.' })
      setLoading(false)
    }
  }

  return (
    <div className="w-full max-w-md mx-auto">
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-bold text-gray-900">{first ? 'Choose your own password' : 'Change password'}</h1>
        <p className="text-sm text-gray-500 mt-2">{first
          ? 'You signed in with a temporary password. Choose your own to open your student portal.'
          : 'Enter your current password, then your new one.'}</p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-4">
        {([
          { label: first ? 'Temporary Password (from your email)' : 'Current Password', value: current, setter: setCurrent },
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
          <div 
            role="alert" 
            aria-live="assertive"
            className={`text-sm px-4 py-3 rounded-xl ${
              message.type === 'success'
                ? 'bg-green-50 text-green-700 border border-green-200'
                : 'bg-red-50 text-red-700 border border-red-200'
            }`}
          >
            {message.text}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 mt-2 rounded-xl text-sm font-semibold text-white transition disabled:opacity-50"
          style={{ background: accent }}
        >
          {loading ? 'Saving…' : 'Save password'}
        </button>
      </form>
    </div>
  )
}