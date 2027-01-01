'use client'
// app/admin/team/page.tsx
// Everything about the admins of one institute: invite, role, permissions, suspend, delete, password email,
// activity. Open to admins with can_manage_admins, for admins whose role is below theirs.

import { Fragment, useEffect, useState, useCallback } from 'react'
import { RoleBadge }          from '@/components/admin/RoleBadge'
import { useAdminPermissions } from '@/hooks/useAdminPermissions'
import type { AdminRole, PermissionKey } from '@/lib/rbac'

// ─── Types ───────────────────────────────────────────────────────────────────

interface AdminRow {
  id:                   string
  name:                 string | null
  email:                string | null
  role:                 AdminRole
  is_active:            boolean
  must_change_password: boolean  // still on the temporary password from the email
  last_role_changed_at: string | null
  permissions:          Record<PermissionKey, boolean>  // what this admin can actually do
  role_defaults:        Record<PermissionKey, boolean>
}

const ALL_ROLES: AdminRole[] = [
  'superadmin', 'owner_admin', 'content_admin', 'ops_admin', 'read_only',
]

const ROLE_HINTS: Partial<Record<AdminRole, string>> = {
  owner_admin:   'Everything, including other admins',
  content_admin: 'Website pages and announcements',
  ops_admin:     'Students, fees, exams, attendance, timetable, resources',
  read_only:     'Can look, cannot change anything',
}

const ACTION_LABELS: Record<string, string> = {
  admin_created: 'Admin added', admin_suspended: 'Admin suspended', admin_reactivated: 'Admin enabled', admin_deleted: 'Admin deleted',
  admin_password_reset: 'Password email sent', admin_role_changed: 'Role changed', role_changed: 'Role changed',
  permissions_changed: 'Permissions changed', cms_publish: 'Website page published', institute_setup: 'Institute created',
  institute_deactivated: 'Institute made inactive', institute_reactivated: 'Institute made active', institute_deleted: 'Institute deleted',
}

const PERMISSION_LABELS: Record<PermissionKey, string> = {
  can_edit_cms:                'Edit CMS',
  can_publish_cms:             'Publish CMS',
  can_edit_branding:           'Edit Branding',
  can_manage_students:         'Manage Students',
  can_manage_fees:             'Manage Fees',
  can_manage_exams:            'Manage Exams',
  can_manage_attendance:       'Manage Attendance',
  can_manage_timetable:        'Manage Timetable',
  can_manage_resources:        'Manage Resources',
  can_manage_announcements:    'Manage Announcements',
  can_manage_admins:           'Manage Admins',
  can_view_audit_logs:         'View Audit Logs',
}

// ─── Role rank (client-side mirror — not imported from lib/rbac to avoid leaking server code) ─
const ROLE_RANK: Record<AdminRole, number> = {
  superadmin: 50, owner_admin: 40, content_admin: 30, ops_admin: 30, read_only: 10,
}
function canEditAdmin(myRole: AdminRole, targetRole: AdminRole): boolean {
  return ROLE_RANK[myRole] > ROLE_RANK[targetRole]
}
function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
  })
}

const ACTION = 'rounded-lg border border-indigo-200 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-50 disabled:opacity-50'
const roleName = (role: string) => role.replace(/_/g, ' ')

/** Sends JSON and returns the answer. Throws the server's own message when it refuses. */
async function send(url: string, method: string, body: unknown) {
  const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new Error(data?.error ?? 'Something went wrong. Please try again.')
  return data
}

// ─── Invite ──────────────────────────────────────────────────────────────────

function InviteForm({ roles, onDone }: { roles: AdminRole[]; onDone: () => void }) {
  const [name,   setName]   = useState('')
  const [email,  setEmail]  = useState('')
  const [role,   setRole]   = useState<AdminRole>('read_only')
  const [saving, setSaving] = useState(false)
  const [result, setResult] = useState<{ msg: string; ok: boolean } | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setResult(null)
    setSaving(true)
    try {
      const { emailSent } = await send('/api/admin/team', 'POST', { name, email, role })
      setResult(emailSent
        ? { ok: true, msg: `Login details sent to ${email}. They choose their own password when they first sign in.` }
        : { ok: false, msg: `${name} was added, but the email could not be sent. Use "Resend login details" below.` })
      setName(''); setEmail(''); setRole('read_only')
      onDone()
    } catch (err) {
      setResult({ ok: false, msg: err instanceof Error ? err.message : 'Could not add the admin.' })
    } finally {
      setSaving(false)
    }
  }

  const input = 'mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500'
  return (
    <form onSubmit={submit} className="mb-6 rounded-xl border border-gray-200 bg-white p-6 shadow-sm space-y-4">
      <h2 className="text-base font-semibold text-gray-900">Invite an admin</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <label className="text-sm font-medium text-gray-700">Full name
          <input required value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Ravi Sharma" className={input} />
        </label>
        <label className="text-sm font-medium text-gray-700">Email
          <input required type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="admin@institute.com" className={input} />
        </label>
        <label className="text-sm font-medium text-gray-700">Role
          <select value={role} onChange={e => setRole(e.target.value as AdminRole)} className={input}>
            {roles.map(r => <option key={r} value={r}>{roleName(r)}</option>)}
          </select>
        </label>
      </div>
      <p className="text-sm text-gray-600">{ROLE_HINTS[role]}. You can fine-tune the permissions afterwards.</p>
      {result && <p role="status" className={`text-sm ${result.ok ? 'text-emerald-700' : 'text-red-700'}`}>{result.msg}</p>}
      <button type="submit" disabled={saving}
        className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
        {saving ? 'Sending…' : 'Send Invite Email'}
      </button>
    </form>
  )
}

// ─── Activity ────────────────────────────────────────────────────────────────

interface ActivityRow { id: string; action_type: string; target_label: string | null; created_at: string }

function ActivityLog() {
  const [rows, setRows] = useState<ActivityRow[] | null>(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    fetch('/api/admin/team/activity')
      .then(r => (r.ok ? r.json() : Promise.reject(new Error())))
      .then(setRows).catch(() => setError(true))
  }, [])
  if (error) return <p className="py-10 text-center text-sm text-red-600">Could not load the activity.</p>
  if (!rows) return <p className="py-10 text-center text-sm text-gray-500">Loading…</p>
  if (rows.length === 0) return <p className="py-10 text-center text-sm text-gray-500">No activity recorded yet.</p>
  return (
    <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 bg-white shadow-sm">
      {rows.map(r => (
        <li key={r.id} className="flex flex-wrap justify-between gap-2 px-5 py-3 text-sm">
          <span className="text-gray-900">{ACTION_LABELS[r.action_type] ?? r.action_type}{r.target_label && <>: <strong className="font-medium">{r.target_label}</strong></>}</span>
          <span className="text-gray-500">{new Date(r.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
        </li>
      ))}
    </ul>
  )
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function AdminTeamPage() {
  const { id: myId, role: myRole, permissions: myPerms, loading: meLoading } = useAdminPermissions()

  const [admins,     setAdmins]     = useState<AdminRow[]>([])
  const [loading,    setLoading]    = useState(true)
  const [error,      setError]      = useState<string | null>(null)
  const [tab,        setTab]        = useState<'admins' | 'activity'>('admins')
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [saving,     setSaving]     = useState<string | null>(null)
  const [toast,      setToast]      = useState<{ msg: string; ok: boolean } | null>(null)

  // ── Fetch ────────────────────────────────────────────────────────────────
  const fetchAdmins = useCallback(async () => {
    setError(null)
    try {
      const res = await fetch('/api/admin/team')
      if (!res.ok) throw new Error((await res.json())?.error ?? `HTTP ${res.status}`)
      setAdmins(await res.json())
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load team.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchAdmins() }, [fetchAdmins])

  // ── Toast ────────────────────────────────────────────────────────────────
  function showToast(msg: string, ok = true) {
    setToast({ msg, ok })
    setTimeout(() => setToast(null), 3500)
  }

  /** Runs one change on an admin, then shows the result and reloads the list. */
  async function change(adminId: string, url: string, method: string, body: unknown, done: string) {
    setSaving(adminId)
    try {
      const data = await send(url, method, body)
      showToast(data?.message ?? done)
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Something went wrong.', false)
    } finally {
      await fetchAdmins()
      setSaving(null)
    }
  }

  const changeRole = (adminId: string, role: AdminRole) =>
    change(adminId, `/api/admin/rbac/${adminId}/role`, 'PATCH', { role }, `Role updated to ${roleName(role)}.`)

  const togglePermission = (adminId: string, key: PermissionKey, current: boolean) =>
    change(adminId, `/api/admin/rbac/${adminId}/permissions`, 'PATCH', { overrides: { [key]: !current } },
      `'${PERMISSION_LABELS[key]}' ${current ? 'revoked' : 'granted'}.`)

  function toggleSuspend(admin: AdminRow) {
    const who = admin.name ?? admin.email
    if (!window.confirm(admin.is_active
      ? `Suspend ${who}? They are signed out, cannot sign in, and lose all permissions.`
      : `Enable ${who}? They can sign in again, with the normal permissions of their role.`)) return
    setExpandedId(null)
    change(admin.id, `/api/admin/team/${admin.id}/status`, 'PATCH', { action: admin.is_active ? 'suspend' : 'enable' },
      `${who} is ${admin.is_active ? 'suspended' : 'active again'}.`)
  }

  function deleteAdmin(admin: AdminRow) {
    const who = admin.name ?? admin.email
    if (!window.confirm(`Delete ${who} for good? Their login is removed and this cannot be undone. Payments, exams and other records they worked on stay, without their name.\n\nTo block them only for a while, use Suspend instead.`)) return
    setExpandedId(null)
    change(admin.id, `/api/admin/team/${admin.id}`, 'DELETE', {}, `${who} was deleted.`)
  }

  function sendLogin(admin: AdminRow) {
    if (admin.must_change_password) {
      const email = window.prompt('Send a new temporary password to this address. Correct it if it was mistyped.', admin.email ?? '')
      if (email === null) return
      change(admin.id, `/api/admin/team/${admin.id}/send-login`, 'POST', { email }, 'Sent.')
    } else if (window.confirm(`Email ${admin.name ?? admin.email} a link to choose a new password?`)) {
      change(admin.id, `/api/admin/team/${admin.id}/send-login`, 'POST', {}, 'Sent.')
    }
  }

  // ── Guards ───────────────────────────────────────────────────────────────
  if (meLoading || loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-300 border-t-indigo-600" />
      </div>
    )
  }

  if (!myPerms?.can_manage_admins) {
    return (
      <div className="p-8 text-center">
        <p className="text-gray-500 text-sm">
          You don&apos;t have permission to manage the admin team.
        </p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-8 text-center">
        <p className="text-red-600 text-sm">{error}</p>
        <button
          onClick={() => { setLoading(true); fetchAdmins() }}
          className="mt-3 text-indigo-600 underline text-sm"
        >
          Retry
        </button>
      </div>
    )
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-gray-900">Admin Team</h1>
        <p className="mt-1 text-sm text-gray-500">
          The admins of your institute. You can only change admins with a role below yours.
        </p>
      </div>

      {myPerms.can_view_audit_logs && (
        <div className="mb-6 flex gap-6 border-b border-gray-200">
          {([['admins', 'Admins'], ['activity', 'Activity']] as const).map(([key, label]) => (
            <button key={key} onClick={() => setTab(key)} aria-pressed={tab === key}
              className={`-mb-px border-b-2 py-2 text-sm font-medium ${tab === key
                ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-gray-600 hover:text-gray-900'}`}>
              {label}
            </button>
          ))}
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-4 right-4 z-50 rounded-lg px-4 py-3 text-sm
            font-medium shadow-lg ${
            toast.ok ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'
          }`}
        >
          {toast.msg}
        </div>
      )}

      {tab === 'activity' ? <ActivityLog /> : <>
      <InviteForm roles={ALL_ROLES.filter(r => canEditAdmin(myRole as AdminRole, r))} onDone={fetchAdmins} />

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              {['Name', 'Email', 'Role', 'Status', 'Actions'].map(h => (
                <th
                  key={h}
                  className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100">
            {admins.map(admin => {
              const isSaving   = saving === admin.id
              // myRole is string | null from hook; cast only after null-check
              const canEdit    =
                myRole !== null &&
                canEditAdmin(myRole as AdminRole, admin.role)
              // A suspended admin has no permissions and no role to change until enabled again
              const isExpanded = expandedId === admin.id && canEdit && admin.is_active

              return (
                // FIX: use named Fragment so React can receive the key prop
                <Fragment key={admin.id}>
                  <tr className="hover:bg-gray-50 transition-colors">
                    {/* Name */}
                    <td className="px-4 py-4">
                      <p className="text-sm font-medium text-gray-900">
                        {admin.name ?? '—'}
                      </p>
                      {admin.last_role_changed_at && (
                        <p className="text-xs text-gray-400 mt-0.5">
                          Role changed {formatDate(admin.last_role_changed_at)}
                        </p>
                      )}
                    </td>

                    {/* Email */}
                    <td className="px-4 py-4 text-sm text-gray-600">
                      {admin.email ?? '—'}
                    </td>

                    {/* Role */}
                    <td className="px-4 py-4">
                      {canEdit && admin.is_active ? (
                        <select
                          value={admin.role}
                          disabled={isSaving}
                          onChange={e =>
                            changeRole(admin.id, e.target.value as AdminRole)
                          }
                          className="text-sm rounded-md border border-gray-300 px-2 py-1
                            focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                          {ALL_ROLES.filter(r =>
                            canEditAdmin(myRole as AdminRole, r)
                          ).map(r => (
                            <option key={r} value={r}>
                              {roleName(r)}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <RoleBadge role={admin.role} />
                      )}
                    </td>

                    {/* Status */}
                    <td className="px-4 py-4">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                          admin.is_active ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            admin.is_active ? 'bg-emerald-500' : 'bg-red-500'
                          }`}
                        />
                        {admin.is_active ? 'Active' : 'Suspended'}
                      </span>
                      {admin.is_active && admin.must_change_password && (
                        <p className="mt-0.5 text-xs text-amber-800">Has not signed in yet</p>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="px-4 py-4">
                      {canEdit ? (
                        <div className="flex flex-wrap items-center gap-2">
                          {admin.is_active && <>
                            <button onClick={() => setExpandedId(isExpanded ? null : admin.id)} aria-expanded={isExpanded}
                              className={ACTION}>
                              {isExpanded ? 'Hide permissions' : 'Permissions'}
                            </button>
                            <button disabled={isSaving} onClick={() => sendLogin(admin)} className={ACTION}>
                              {admin.must_change_password ? 'Resend login details' : 'Email reset link'}
                            </button>
                          </>}
                          <button disabled={isSaving} onClick={() => toggleSuspend(admin)}
                            className={`rounded-lg border px-3 py-1.5 text-xs font-medium disabled:opacity-50 ${admin.is_active
                              ? 'border-red-300 text-red-700 hover:bg-red-50' : 'border-emerald-300 text-emerald-800 hover:bg-emerald-50'}`}>
                            {admin.is_active ? 'Suspend' : 'Enable'}
                          </button>
                          {myRole === 'superadmin' && (
                            <button disabled={isSaving} onClick={() => deleteAdmin(admin)}
                              className="rounded-lg border border-red-700 bg-red-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50">
                              Delete
                            </button>
                          )}
                        </div>
                      ) : admin.id === myId ? (
                        <a href="/account/password" className="text-sm font-medium text-indigo-600 hover:underline">Change my password</a>
                      ) : null}
                    </td>
                  </tr>

                  {/* Expanded permissions panel */}
                  {isExpanded && (
                    <tr>
                      <td
                        colSpan={5}
                        className="bg-gray-50 px-6 py-5"
                      >
                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
                          Permissions
                          <span className="ml-2 font-normal normal-case text-gray-500">
                            Ticked = allowed. Blue was added to the role, red was taken away. Changing the role resets these.
                          </span>
                        </p>

                        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                          {(
                            Object.entries(PERMISSION_LABELS) as [
                              PermissionKey,
                              string,
                            ][]
                          ).map(([key, label]) => {
                            const allowed   = admin.permissions[key]
                            const isDefault = allowed === admin.role_defaults[key]
                            // Nobody can hand out a permission they do not have
                            const locked    = !allowed && !myPerms?.[key]
                            return (
                              <label
                                key={key}
                                className={`flex items-center gap-2 rounded-md
                                  px-3 py-2 cursor-pointer text-sm border
                                  transition-colors ${
                                  !isDefault && allowed
                                    ? 'bg-blue-50 border-blue-200 text-blue-800'
                                    : !isDefault && !allowed
                                    ? 'bg-red-50 border-red-200 text-red-700'
                                    : 'bg-white border-gray-200 text-gray-700'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={allowed}
                                  disabled={isSaving || locked}
                                  title={locked ? 'You do not have this permission yourself' : undefined}
                                  onChange={() =>
                                    togglePermission(
                                      admin.id,
                                      key,
                                      allowed,
                                    )
                                  }
                                  className="rounded border-gray-300 text-indigo-600
                                    focus:ring-indigo-500"
                                />
                                {label}
                              </label>
                            )
                          })}
                        </div>

                        {isSaving && (
                          <p className="mt-3 text-xs text-gray-400 animate-pulse">
                            Saving&hellip;
                          </p>
                        )}
                      </td>
                    </tr>
                  )}
                </Fragment>
              )
            })}
          </tbody>
        </table>

        {admins.length === 0 && (
          <p className="py-12 text-center text-sm text-gray-400">
            No admin accounts found.
          </p>
        )}
      </div>
      </>}
    </div>
  )
}
