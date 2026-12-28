// app/reset-password/page.tsx
// Opened from the "Forgot password" email. The token is only used when the form is sent, because
// some mail apps open links by themselves to scan them, which would use it up.
'use client'

import { Suspense, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

const INPUT = `w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2
  focus:ring-[#01696f] focus:border-transparent disabled:opacity-50 transition`

function ResetPasswordForm() {
  const token = useSearchParams().get('token')
  const name = useGlobalConfig().config?.name
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return }
    if (password !== confirm) { setError('Passwords do not match.'); return }
    setError('')
    setSaving(true)
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      })
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error)
      setDone(true)
      // A full page load, so the new sign-in is picked up everywhere
      setTimeout(() => { window.location.href = '/dashboard/student' }, 1000)
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'Something went wrong. Please try again.')
      setSaving(false)
    }
  }

  return (
    <div className="w-full max-w-sm bg-white rounded-2xl shadow-md p-8 space-y-6">
      <div>
        {name && <p className="text-sm font-medium text-gray-600">{name}</p>}
        <h1 className="text-2xl font-bold text-gray-900">Choose a new password</h1>
      </div>

      {!token && (
        <p role="alert" className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
          This page only works from the link in your password reset email.
        </p>
      )}
      {error && <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3">{error}</p>}
      {done && (
        <p role="status" className="text-sm text-green-800 bg-green-50 border border-green-200 rounded-xl px-4 py-3">
          Password changed. Opening your portal…
        </p>
      )}

      {token && !done && (
        <form onSubmit={submit} className="space-y-4">
          <label className="block text-sm font-medium text-gray-700">
            New password
            <input type={show ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)}
              placeholder="At least 8 characters" required disabled={saving} autoComplete="new-password" className={`mt-1 ${INPUT}`} />
          </label>
          <label className="block text-sm font-medium text-gray-700">
            Type it again
            <input type={show ? 'text' : 'password'} value={confirm} onChange={e => setConfirm(e.target.value)}
              required disabled={saving} autoComplete="new-password" className={`mt-1 ${INPUT}`} />
          </label>
          <label className="flex items-center gap-2 text-sm text-gray-600">
            <input type="checkbox" checked={show} onChange={e => setShow(e.target.checked)} /> Show password
          </label>
          <button type="submit" disabled={saving}
            className="w-full py-2.5 rounded-xl text-white text-sm font-semibold transition bg-[#01696f] hover:bg-[#0c4e54]
              disabled:opacity-60 disabled:cursor-not-allowed">
            {saving ? 'Saving…' : 'Save password'}
          </button>
        </form>
      )}

      <p className="text-center text-sm text-gray-600">
        <a href="/reset-password/request" className="text-[#01696f] hover:underline font-medium">Request a new link</a>
        {' or '}
        <a href="/portal?tab=student" className="text-[#01696f] hover:underline font-medium">sign in</a>
      </p>
    </div>
  )
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <Suspense fallback={null}><ResetPasswordForm /></Suspense>
    </div>
  )
}
