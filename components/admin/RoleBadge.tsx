// components/admin/RoleBadge.tsx
// Visual badge for admin roles — used in the team management table.

import type { AdminRole } from '@/lib/rbac'

const ROLE_LABELS: Record<AdminRole, string> = {
  superadmin:    'Superadmin',
  owner_admin:   'Owner Admin',
  content_admin: 'Content Admin',
  ops_admin:     'Ops Admin',
  read_only:     'Read Only',
}

const ROLE_COLORS: Record<AdminRole, string> = {
  superadmin:    'bg-purple-100 text-purple-800 ring-purple-300',
  owner_admin:   'bg-blue-100 text-blue-800 ring-blue-300',
  content_admin: 'bg-emerald-100 text-emerald-800 ring-emerald-300',
  ops_admin:     'bg-amber-100 text-amber-800 ring-amber-300',
  read_only:     'bg-gray-100 text-gray-600 ring-gray-300',
}

export function RoleBadge({ role }: { role: AdminRole }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
        ROLE_COLORS[role] ?? 'bg-gray-100 text-gray-600 ring-gray-300'
      }`}
    >
      {ROLE_LABELS[role] ?? role}
    </span>
  )
}
