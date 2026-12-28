'use client'
// app/admin/superadmin/page.tsx
// Step 10 — Superadmin Command Center
// Full admin lifecycle management: create · suspend/enable · reset password · activity feed
// Phase A Task 4 — added '🏫 Setup Wizard' tab

import { Fragment, useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAdminPermissions }  from '@/hooks/useAdminPermissions'
import { RoleBadge }            from '@/components/admin/RoleBadge'
import type { AdminRole }       from '@/lib/rbac'
import CloseOnEscape from '@/components/ui/CloseOnEscape'

// ─── Types ───────────────────────────────────────────────────────────────────

interface AdminRow {
  id:                   string
  name:                 string | null
  email:                string | null
  role:                 AdminRole
  is_active:            boolean
  created_at:           string
  last_role_changed_at: string | null
  last_login_at:        string | null
  tenant_id:            string | null
}

interface Institute { id: string; name: string; slug: string | null; url: string | null }

interface AuditRow {
  id:          string
  action_type: string
  target_type: string
  target_id:   string | null
  actor_admin_id: string | null
  metadata:    Record<string, unknown> | null
  created_at:  string
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const ASSIGNABLE_ROLES: AdminRole[] = ['owner_admin', 'content_admin', 'ops_admin', 'read_only']

function fmtDate(iso: string | null) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
  })
}
function fmtDateTime(iso: string | null) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

const ACTION_LABEL: Record<string, string> = {
  admin_created:        '🆕 Admin created',
  admin_suspended:      '🚫 Admin suspended',
  admin_reactivated:    '✅ Admin re-enabled',
  admin_password_reset: '🔑 Password reset sent',
  admin_role_changed:   '🎭 Role changed',
  permissions_changed:  '🔐 Permissions updated',
  branding_updated:     '🎨 Branding updated',
  cms_publish:          '📄 CMS published',
  cms_rollback:         '↩️ CMS rolled back',
  institute_setup:      '🏫 Institute setup / updated',
}

// ─── Inline Create Form ───────────────────────────────────────────────────────

function CreateAdminForm({ institutes, onCreated }: { institutes: Institute[]; onCreated: () => void }) {
  const [name,    setName]    = useState('')
  const [email,   setEmail]   = useState('')
  const [role,    setRole]    = useState<AdminRole>('read_only')
  const [picked,  setPicked]  = useState('')
  const tenantId = institutes.length === 1 ? institutes[0].id : picked
  const [saving,  setSaving]  = useState(false)
  const [err,     setErr]     = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    setSuccess(null)
    setSaving(true)
    try {
      const res = await fetch('/api/admin/superadmin/admins/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, role, tenant_id: tenantId || undefined }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error ?? 'Failed to create admin.')
      setSuccess(`Invite sent to ${email}! They'll receive an email to set their password.`)
      setName(''); setEmail(''); setRole('read_only')
      onCreated()
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Unknown error.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-4">
      <h2 className="text-base font-semibold text-gray-800">➕ Invite New Admin</h2>

      {institutes.length > 1 && (
        <label className="block text-xs font-medium text-gray-600">
          Institute
          <select
            required value={picked} onChange={e => setPicked(e.target.value)}
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm
              focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">Choose the institute this admin will manage</option>
            {institutes.map(t => <option key={t.id} value={t.id}>{t.name}{t.slug ? ` (${t.slug})` : ''}</option>)}
          </select>
        </label>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Full Name</label>
          <input
            type="text" required value={name} onChange={e => setName(e.target.value)}
            placeholder="e.g. Ravi Sharma"
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm
              focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Email Address</label>
          <input
            type="email" required value={email} onChange={e => setEmail(e.target.value)}
            placeholder="admin@institute.com"
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm
              focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Starting Role</label>
          <select
            value={role} onChange={e => setRole(e.target.value as AdminRole)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm
              focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {ASSIGNABLE_ROLES.map(r => (
              <option key={r} value={r}>{r.replace('_', ' ')}</option>
            ))}
          </select>
        </div>
      </div>

      {err     && <p className="text-sm text-red-600">{err}</p>}
      {success && <p className="text-sm text-emerald-600">{success}</p>}

      <button
        type="submit" disabled={saving}
        className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5
          text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60
          transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500"
      >
        {saving ? 'Sending invite…' : 'Send Invite Email'}
      </button>
    </form>
  )
}

// ─── Setup Wizard Card ────────────────────────────────────────────────────────

function SetupWizardCard({ institutes }: { institutes: Institute[] }) {
  const router = useRouter()
  return (
    <div className="rounded-xl border border-teal-200 bg-teal-50 p-6 space-y-4">
      <div className="flex items-start gap-4">
        <span className="text-3xl">🏫</span>
        <div>
          <h2 className="text-base font-bold text-teal-900">Add a New Institute</h2>
          <p className="text-sm text-teal-700 mt-1">
            Creates a separate institute with its own website, admins, students and enquiries.
            To change an existing institute, use its Settings page instead.
          </p>
        </div>
      </div>

      <ul className="text-sm text-teal-700 space-y-1 list-disc list-inside">
        <li><strong>Step 1 — Identity:</strong> Name, web address, tagline, contact info, address</li>
        <li><strong>Step 2 — Branding:</strong> Colours, logo, favicon, SEO title &amp; description</li>
        <li><strong>Step 3 — Review &amp; Create:</strong> Existing institutes are never changed</li>
      </ul>

      <div className="flex items-center gap-3">
        <button
          onClick={() => router.push('/admin/superadmin/create-institute')}
          className="px-5 py-2.5 rounded-xl bg-teal-600 text-white text-sm font-semibold
            hover:bg-teal-700 transition-colors"
        >
          🚀 Open Wizard
        </button>
      </div>

      {institutes.length > 0 && (
        <div className="rounded-lg border border-teal-200 bg-white divide-y divide-gray-100">
          {institutes.map(t => (
            <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
              <span className="font-medium text-gray-900">{t.name}</span>
              {t.url
                ? <a href={t.url} className="text-teal-700 underline break-all">{t.url.replace(/^https?:\/\//, '')}</a>
                : <span className="text-gray-500">Website opens once a domain is connected</span>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────

function SetPasswordModal({ admin, onClose, onDone }: { admin: AdminRow; onClose: () => void; onDone: () => void }) {
  const [password, setPassword] = useState('')
  const [confirm,  setConfirm]  = useState('')
  const [saving,   setSaving]   = useState(false)
  const [err,      setErr]      = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (password.length < 8)  { setErr('Use at least 8 characters.'); return }
    if (password !== confirm) { setErr('The passwords do not match.'); return }
    setSaving(true); setErr(null)
    try {
      const res = await fetch(`/api/admin/superadmin/admins/${admin.id}/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newPassword: password }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error)
      onDone()
    } catch (e: unknown) {
      setErr(e instanceof Error && e.message ? e.message : 'Could not change the password.')
      setSaving(false)
    }
  }

  const input = 'mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500'
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <CloseOnEscape onClose={onClose} />
      <form onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby="set-pw-title"
        className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6 shadow-xl">
        <div>
          <h2 id="set-pw-title" className="text-base font-semibold text-gray-900">Set a new password</h2>
          <p className="mt-1 text-sm text-gray-500 break-words">
            For {admin.name ?? admin.email}. Their old password stops working. Share the new one with them yourself.
          </p>
        </div>
        <label className="block text-sm font-medium text-gray-700">
          New password
          <input autoFocus type="password" autoComplete="new-password" value={password}
            onChange={e => setPassword(e.target.value)} className={input} />
        </label>
        <label className="block text-sm font-medium text-gray-700">
          Type it again
          <input type="password" autoComplete="new-password" value={confirm}
            onChange={e => setConfirm(e.target.value)} className={input} />
        </label>
        {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-gray-200 px-4 py-2 text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
          <button type="submit" disabled={saving}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50">
            {saving ? 'Saving…' : 'Set password'}
          </button>
        </div>
      </form>
    </div>
  )
}

export default function SuperadminCommandCenter() {
  const { role: myRole, loading: meLoading } = useAdminPermissions()

  const [tab,      setTab]     = useState<'admins' | 'activity' | 'setup'>('admins')
  const [admins,   setAdmins]  = useState<AdminRow[]>([])
  const [institutes, setInstitutes] = useState<Institute[]>([])
  const [activity, setActivity]= useState<AuditRow[]>([])
  const [loading,  setLoading] = useState(true)
  const [toast,    setToast]   = useState<{ msg: string; ok: boolean } | null>(null)
  const [busyId,   setBusyId]  = useState<string | null>(null)
  const [pwAdmin,  setPwAdmin] = useState<AdminRow | null>(null)

  function showToast(msg: string, ok = true) {
    setToast({ msg, ok })
    setTimeout(() => setToast(null), 4000)
  }

  const fetchAdmins = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/superadmin/admins')
      if (!res.ok) throw new Error((await res.json())?.error)
      setAdmins(await res.json())
    } catch { /* show empty */ }
    finally { setLoading(false) }
  }, [])

  const fetchActivity = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/superadmin/activity')
      if (res.ok) setActivity(await res.json())
    } catch { /* noop */ }
  }, [])

  useEffect(() => {
    fetch('/api/admin/superadmin/institutes')
      .then(r => (r.ok ? r.json() : null))
      .then(d => setInstitutes(d?.institutes ?? []))
      .catch(() => {})
    fetchAdmins()
    fetchActivity()
  }, [fetchAdmins, fetchActivity])

  async function toggleSuspend(admin: AdminRow) {
    const action = admin.is_active ? 'suspend' : 'enable'
    const ok = window.confirm(
      action === 'suspend'
        ? `Suspend ${admin.name ?? admin.email}? They will be immediately logged out.`
        : `Re-enable ${admin.name ?? admin.email}?`
    )
    if (!ok) return
    setBusyId(admin.id)
    try {
      const res = await fetch(`/api/admin/superadmin/admins/${admin.id}/disable`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error)
      showToast(
        action === 'suspend'
          ? `${admin.name ?? admin.email} has been suspended.`
          : `${admin.name ?? admin.email} is now active again.`
      )
      await fetchAdmins(); await fetchActivity()
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Action failed.', false)
    } finally { setBusyId(null) }
  }

  async function sendPasswordReset(admin: AdminRow) {
    if (!window.confirm(`Send a password reset email to ${admin.email}?`)) return
    setBusyId(admin.id)
    try {
      const res = await fetch(`/api/admin/superadmin/admins/${admin.id}/reset-password`, { method: 'POST' })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error)
      showToast(`Password reset email sent to ${admin.email}.`)
      await fetchActivity()
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Failed to send reset email.', false)
    } finally { setBusyId(null) }
  }

  if (meLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-200 border-t-indigo-600" />
      </div>
    )
  }
  if (myRole !== 'superadmin') {
    return (
      <div className="p-10 text-center">
        <p className="text-3xl mb-3">🔒</p>
        <p className="text-gray-500 text-sm">This area is restricted to Superadmins only.</p>
      </div>
    )
  }

  const total    = admins.length
  const active   = admins.filter(a => a.is_active).length
  const inactive = total - active

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-8">

      <div>
        <h1 className="text-2xl font-bold text-gray-900">🛡️ Superadmin Command Center</h1>
        <p className="mt-1 text-sm text-gray-500">
          Full control over admin accounts — create, suspend, reset passwords, monitor activity, and configure the institute.
        </p>
      </div>

      {toast && (
        <div className={`fixed top-4 right-4 z-50 rounded-xl px-5 py-3 text-sm font-medium
          shadow-xl ${ toast.ok ? 'bg-emerald-600' : 'bg-red-600' } text-white`}>
          {toast.msg}
        </div>
      )}

      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Total Admins', value: total,    color: 'text-indigo-700',  bg: 'bg-indigo-50',  border: 'border-indigo-200' },
          { label: 'Active',       value: active,   color: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200' },
          { label: 'Suspended',    value: inactive, color: 'text-red-700',     bg: 'bg-red-50',     border: 'border-red-200' },
        ].map(s => (
          <div key={s.label} className={`rounded-xl border ${s.border} ${s.bg} p-4 text-center`}>
            <p className={`text-3xl font-bold ${s.color}`}>{s.value}</p>
            <p className="text-xs text-gray-500 mt-1">{s.label}</p>
          </div>
        ))}
      </div>

      <CreateAdminForm institutes={institutes} onCreated={() => { fetchAdmins(); fetchActivity() }} />

      <div className="border-b border-gray-200">
        <nav className="-mb-px flex gap-6">
          {([
            { key: 'admins',   label: '👥 All Admins' },
            { key: 'activity', label: '📋 Activity Log' },
            { key: 'setup',    label: '🏫 Institutes' },
          ] as const).map(t => (
            <button key={t.key} onClick={() => setTab(t.key)}
              className={`py-2 text-sm font-medium border-b-2 transition-colors ${
                tab === t.key
                  ? 'border-indigo-600 text-indigo-700'
                  : 'border-transparent text-gray-500 hover:text-gray-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </div>

      {tab === 'admins' && (
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          {loading ? (
            <div className="flex justify-center py-16">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-200 border-t-indigo-600" />
            </div>
          ) : admins.length === 0 ? (
            <p className="py-12 text-center text-sm text-gray-400">No admin accounts found.</p>
          ) : (
            <table className="min-w-full divide-y divide-gray-100">
              <thead className="bg-gray-50">
                <tr>
                  {['Admin', 'Role', 'Status', 'Joined', 'Last Login', 'Actions'].map(h => (
                    <th key={h} className="px-5 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {admins.map(admin => {
                  const isBusy = busyId === admin.id
                  return (
                    <Fragment key={admin.id}>
                      <tr className={`transition-colors ${
                        admin.is_active ? 'hover:bg-gray-50' : 'bg-red-50/40 hover:bg-red-50'
                      }`}>
                        <td className="px-5 py-4">
                          <p className="text-sm font-semibold text-gray-900">{admin.name ?? '—'}</p>
                          <p className="text-xs text-gray-400">{admin.email}</p>
                          {institutes.length > 1 && (
                            <p className="text-xs text-gray-500">
                              {institutes.find(t => t.id === admin.tenant_id)?.name ?? 'All institutes'}
                            </p>
                          )}
                        </td>
                        <td className="px-5 py-4"><RoleBadge role={admin.role} /></td>
                        <td className="px-5 py-4">
                          <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                            admin.is_active ? 'text-emerald-700' : 'text-red-600'
                          }`}>
                            <span className={`h-2 w-2 rounded-full ${
                              admin.is_active ? 'bg-emerald-400' : 'bg-red-400'
                            }`} />
                            {admin.is_active ? 'Active' : 'Suspended'}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-xs text-gray-500">{fmtDate(admin.created_at)}</td>
                        <td className="px-5 py-4 text-xs text-gray-500">{fmtDate(admin.last_login_at)}</td>
                        <td className="px-5 py-4">
                          {admin.role === 'superadmin' ? (
                            <span className="text-xs text-gray-400 italic">Protected</span>
                          ) : (
                            <div className="flex items-center gap-3">
                              <button disabled={isBusy} onClick={() => toggleSuspend(admin)}
                                className={`text-xs font-medium px-3 py-1.5 rounded-lg border
                                  transition-colors disabled:opacity-50 ${
                                  admin.is_active
                                    ? 'border-red-300 text-red-700 hover:bg-red-50'
                                    : 'border-emerald-300 text-emerald-700 hover:bg-emerald-50'
                                }`}
                              >
                                {isBusy ? '…' : admin.is_active ? '🚫 Suspend' : '✅ Enable'}
                              </button>
                              <button disabled={isBusy} onClick={() => sendPasswordReset(admin)}
                                className="text-xs font-medium px-3 py-1.5 rounded-lg border
                                  border-indigo-200 text-indigo-700 hover:bg-indigo-50
                                  transition-colors disabled:opacity-50"
                              >
                                {isBusy ? '…' : 'Email reset link'}
                              </button>
                              <button disabled={isBusy} onClick={() => setPwAdmin(admin)}
                                className="text-xs font-medium px-3 py-1.5 rounded-lg border
                                  border-indigo-200 text-indigo-700 hover:bg-indigo-50
                                  transition-colors disabled:opacity-50"
                              >
                                Set password
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {pwAdmin && (
        <SetPasswordModal
          admin={pwAdmin}
          onClose={() => setPwAdmin(null)}
          onDone={() => {
            showToast(`Password changed for ${pwAdmin.name ?? pwAdmin.email}.`)
            setPwAdmin(null)
            fetchActivity()
          }}
        />
      )}

      {tab === 'activity' && (
        <div className="space-y-2">
          {activity.length === 0 ? (
            <p className="py-10 text-center text-sm text-gray-400">No activity recorded yet.</p>
          ) : (
            activity.map(ev => (
              <div key={ev.id}
                className="flex items-start gap-4 rounded-xl border border-gray-100
                  bg-white px-5 py-4 shadow-sm">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-800">
                    {ACTION_LABEL[ev.action_type] ?? ev.action_type}
                  </p>
                  {ev.metadata && (
                    <p className="text-xs text-gray-500 mt-0.5 truncate">
                      {Object.entries(ev.metadata)
                        .map(([k, v]) => `${k}: ${v}`)
                        .join(' · ')}
                    </p>
                  )}
                </div>
                <p className="text-xs text-gray-400 whitespace-nowrap">
                  {fmtDateTime(ev.created_at)}
                </p>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'setup' && <SetupWizardCard institutes={institutes} />}
    </div>
  )
}
