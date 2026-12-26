'use client'
// app/admin/team/page.tsx
// Step 9 — Admin Team Management UI
// Lists all admins in the tenant; owner_admin+ can change roles and
// toggle individual permission overrides. Superadmin sees all admins.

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
  last_role_changed_at: string | null
  permissions:          Record<PermissionKey, boolean>  // what this admin can actually do
  role_defaults:        Record<PermissionKey, boolean>
}

const ALL_ROLES: AdminRole[] = [
  'superadmin', 'owner_admin', 'content_admin', 'ops_admin', 'read_only',
]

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
  can_reset_admin_passwords:   'Reset Admin Passwords',
  can_reset_student_passwords: 'Reset Student Passwords',
}

// ─── Role rank (client-side mirror — not imported from lib/rbac to avoid leaking server code) ─
const ROLE_RANK: Record<AdminRole, number> = {
  superadmin: 50, owner_admin: 40, content_admin: 30, ops_admin: 30, read_only: 10,
}
function canEditAdmin(myRole: AdminRole, targetRole: AdminRole): boolean {
  return ROLE_RANK[myRole] > ROLE_RANK[targetRole]
}
function canAssignTarget(myRole: AdminRole, targetRole: AdminRole): boolean {
  return ROLE_RANK[myRole] > ROLE_RANK[targetRole]
}
function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
  })
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function AdminTeamPage() {
  const { role: myRole, permissions: myPerms, loading: meLoading } = useAdminPermissions()

  const [admins,     setAdmins]     = useState<AdminRow[]>([])
  const [loading,    setLoading]    = useState(true)
  const [error,      setError]      = useState<string | null>(null)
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

  // ── Change role ──────────────────────────────────────────────────────────
  async function changeRole(adminId: string, newRole: AdminRole) {
    setSaving(adminId)
    try {
      const res = await fetch(`/api/admin/rbac/${adminId}/role`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: newRole }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error ?? 'Failed to update role.')
      showToast(`Role updated to ${newRole}.`)
      await fetchAdmins()
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Error updating role.', false)
    } finally {
      setSaving(null)
    }
  }

  // ── Toggle permission ────────────────────────────────────────────────────
  async function togglePermission(
    adminId: string,
    key: PermissionKey,
    currentValue: boolean,
  ) {
    setSaving(adminId)
    try {
      const res = await fetch(`/api/admin/rbac/${adminId}/permissions`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ overrides: { [key]: !currentValue } }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error ?? 'Failed to update permission.')
      showToast(
        `'${PERMISSION_LABELS[key]}' ${
          !currentValue ? 'granted' : 'revoked'
        }.`
      )
      await fetchAdmins()
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Error updating permission.', false)
    } finally {
      setSaving(null)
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
    <div className="max-w-5xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-gray-900">Admin Team</h1>
        <p className="mt-1 text-sm text-gray-500">
          Manage roles and permissions for staff accounts.
          You can only modify admins with a role below yours.
        </p>
      </div>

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

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              {['Name', 'Email', 'Role', 'Status', 'Actions'].map(h => (
                <th
                  key={h}
                  className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100">
            {admins.map(admin => {
              const isExpanded = expandedId === admin.id
              const isSaving   = saving === admin.id
              // myRole is string | null from hook; cast only after null-check
              const canEdit    =
                myRole !== null &&
                canEditAdmin(myRole as AdminRole, admin.role)

              return (
                // FIX: use named Fragment so React can receive the key prop
                <Fragment key={admin.id}>
                  <tr className="hover:bg-gray-50 transition-colors">
                    {/* Name */}
                    <td className="px-6 py-4">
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
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {admin.email ?? '—'}
                    </td>

                    {/* Role */}
                    <td className="px-6 py-4">
                      {canEdit ? (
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
                            canAssignTarget(myRole as AdminRole, r)
                          ).map(r => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <RoleBadge role={admin.role} />
                      )}
                    </td>

                    {/* Status */}
                    <td className="px-6 py-4">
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
                    </td>

                    {/* Actions */}
                    <td className="px-6 py-4">
                      {canEdit && (
                        <button
                          onClick={() =>
                            setExpandedId(isExpanded ? null : admin.id)
                          }
                          className="text-sm text-indigo-600 hover:text-indigo-800 font-medium"
                        >
                          {isExpanded ? 'Collapse' : 'Permissions ▾'}
                        </button>
                      )}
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
    </div>
  )
}
