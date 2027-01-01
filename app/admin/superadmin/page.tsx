'use client'
// app/admin/superadmin/page.tsx
// Institutes. Only for the platform team: every institute, its web address and its one superadmin.
// The admins of an institute are managed by its own superadmin on /admin/team.

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useAdminPermissions } from '@/hooks/useAdminPermissions'

interface Institute {
  id: string; name: string; slug: string | null; url: string | null
  inactiveSince: string | null; locked: boolean
  superadmin: { name: string | null; email: string | null; waiting: boolean; you: boolean } | null
}
type Notice = { id: string; msg: string; ok: boolean }

const INPUT = 'rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500'
const BUTTON = 'rounded-lg border border-indigo-200 px-3 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-50 disabled:opacity-50'
const DANGER = 'rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50'

/** For an institute without a superadmin, or whose superadmin has not signed in yet (email can still be corrected). */
function SuperadminForm({ institute, busy, onSend }: {
  institute: Institute; busy: boolean; onSend: (body: { name: string; email: string }) => void
}) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState(institute.superadmin?.email ?? '')
  return (
    <form onSubmit={e => { e.preventDefault(); onSend({ name, email }) }} className="flex flex-wrap items-center gap-2">
      {!institute.superadmin && (
        <input required aria-label="Superadmin name" placeholder="Superadmin name" value={name} onChange={e => setName(e.target.value)} className={INPUT} />
      )}
      <input required type="email" aria-label="Superadmin email" placeholder="Superadmin email" value={email} onChange={e => setEmail(e.target.value)} className={INPUT} />
      <button disabled={busy} className={BUTTON}>
        {busy ? 'Sending…' : institute.superadmin ? 'Resend login details' : 'Add superadmin'}
      </button>
    </form>
  )
}

/** Last step before an inactive institute is gone: its name has to be typed. */
function DeleteForm({ name, busy, onDelete, onCancel }: {
  name: string; busy: boolean; onDelete: (typed: string) => void; onCancel: () => void
}) {
  const [typed, setTyped] = useState('')
  return (
    <form onSubmit={e => { e.preventDefault(); onDelete(typed) }} className="space-y-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm">
      <p className="text-red-900">
        This deletes {name} with its website, admins, students, logins, fees, results, applications and files.
        <strong className="font-semibold"> It cannot be undone.</strong>
      </p>
      <label className="block text-red-900">
        Type <strong className="font-semibold">{name}</strong> to confirm
        <input autoFocus autoComplete="off" value={typed} onChange={e => setTyped(e.target.value)} className={`mt-1 block w-full max-w-sm bg-white text-gray-900 ${INPUT}`} />
      </label>
      <div className="flex gap-2">
        <button disabled={busy || typed.trim() !== name.trim()} className="rounded-lg bg-red-700 px-3 py-2 font-medium text-white hover:bg-red-800 disabled:opacity-50">
          {busy ? 'Deleting…' : 'Delete for good'}
        </button>
        <button type="button" disabled={busy} onClick={onCancel} className="rounded-lg px-3 py-2 font-medium text-gray-700 hover:bg-white">Cancel</button>
      </div>
    </form>
  )
}

export default function InstitutesPage() {
  const { is_platform_owner: allowed, loading: meLoading } = useAdminPermissions()
  const [institutes, setInstitutes] = useState<Institute[] | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/superadmin/institutes').catch(() => null)
    const data = await res?.json().catch(() => null)
    if (res?.ok) { setInstitutes(data.institutes); setError('') }
    else setError(data?.error ?? 'Could not load the institutes.')
  }, [])
  useEffect(() => { if (allowed) load() }, [allowed, load])

  /** Sends a change and shows the answer next to the institute, or above the list once it is deleted. */
  async function change(id: string, path: string, method: string, body: object, done: string) {
    setBusy(id)
    setNotice(null)
    const res = await fetch(`/api/admin/superadmin/institutes/${id}${path}`, {
      method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    }).catch(() => null)
    const data = await res?.json().catch(() => null)
    const ok = !!res?.ok
    setNotice({
      id: ok && method === 'DELETE' ? 'list' : id, ok,
      msg: ok ? data?.message ?? done : data?.error ?? 'Something went wrong. Please try again.',
    })
    if (ok) setDeleting(null)
    await load()
    setBusy(null)
  }
  const sendLogin = (id: string, body: { name?: string; email: string | null }) => change(id, '/superadmin', 'POST', body, 'Login details sent.')

  function setActive(t: Institute, active: boolean) {
    if (!active && !window.confirm(
      `Make ${t.name} inactive? Its website closes and nobody there can sign in. Nothing is deleted, and you can make it active again at any time.`)) return
    change(t.id, '', 'PATCH', { active }, active ? `${t.name} is active again.` : `${t.name} is now inactive. All its data is kept.`)
  }

  if (meLoading) return <p className="p-10 text-center text-sm text-gray-500">Loading…</p>
  if (!allowed) return <p className="p-10 text-center text-sm text-gray-600">This area is only for the platform team.</p>

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Institutes</h1>
          <p className="mt-1 max-w-xl text-sm text-gray-600">
            Each institute is separate, with its own website, admins, students and one superadmin. Only the platform team sees this page.
          </p>
        </div>
        <Link href="/admin/superadmin/create-institute" className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700">
          Add an institute
        </Link>
      </div>

      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {notice?.id === 'list' && <p role="status" className="text-sm text-emerald-700">{notice.msg}</p>}
      {!institutes && !error && <p className="text-sm text-gray-500">Loading…</p>}

      {institutes?.map(t => (
        <section key={t.id} aria-label={t.name} className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-gray-900">
              {t.name}
              {t.inactiveSince && (
                <span className="ml-2 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-900">
                  Inactive since {new Date(t.inactiveSince).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                </span>
              )}
            </h2>
            {t.inactiveSince
              ? <span className="text-sm text-gray-600">Website and logins are closed. All data is kept.</span>
              : t.url
              ? <a href={t.url} className="break-all text-sm text-indigo-700 underline">{t.url.replace(/^https?:\/\//, '')}</a>
              : <span className="text-sm text-gray-600">Website opens once a domain is connected</span>}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <p className="text-gray-700">
              {t.superadmin ? <>Superadmin: <strong className="font-medium">{t.superadmin.name ?? t.superadmin.email}</strong>{t.superadmin.name && ` (${t.superadmin.email})`}</> : 'No superadmin yet'}
              {t.superadmin?.waiting && <span className="ml-2 text-amber-800">Has not signed in yet</span>}
            </p>
            {t.inactiveSince ? null : t.superadmin?.you
              ? <a href="/account/password" className={BUTTON}>Change my password</a>
              : t.superadmin && !t.superadmin.waiting
                ? <button disabled={busy === t.id} className={BUTTON} onClick={() => {
                    if (window.confirm(`Email ${t.superadmin!.email} a new temporary password? Their current password stops working.`))
                      sendLogin(t.id, { email: t.superadmin!.email })
                  }}>{busy === t.id ? 'Sending…' : 'Send new temporary password'}</button>
                : <SuperadminForm key={t.superadmin?.email ?? 'none'} institute={t} busy={busy === t.id} onSend={body => sendLogin(t.id, body)} />}
          </div>
          {!t.locked && (deleting === t.id
            ? <DeleteForm name={t.name} busy={busy === t.id} onCancel={() => setDeleting(null)}
                onDelete={name => change(t.id, '', 'DELETE', { name }, `${t.name} was deleted.`)} />
            : (
              <div className="flex flex-wrap gap-2 border-t border-gray-100 pt-3">
                {t.inactiveSince ? (
                  <>
                    <button disabled={busy === t.id} className={BUTTON} onClick={() => setActive(t, true)}>Make active</button>
                    <button disabled={busy === t.id} className={DANGER} onClick={() => { setNotice(null); setDeleting(t.id) }}>Delete permanently</button>
                  </>
                ) : (
                  <button disabled={busy === t.id} className={DANGER} onClick={() => setActive(t, false)}>Make inactive</button>
                )}
              </div>
            ))}
          {notice?.id === t.id && <p role="status" className={`text-sm ${notice.ok ? 'text-emerald-700' : 'text-red-700'}`}>{notice.msg}</p>}
        </section>
      ))}
    </div>
  )
}
