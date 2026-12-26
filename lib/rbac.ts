// lib/rbac.ts
// Central RBAC logic for server-side API routes and Server Components.
// ⚠️  Never import this in client components.

export type AdminRole =
  | 'superadmin'
  | 'owner_admin'
  | 'content_admin'
  | 'ops_admin'
  | 'read_only'

// Numeric hierarchy — higher = more privileged.
const ROLE_RANK: Record<AdminRole, number> = {
  superadmin:    50,
  owner_admin:   40,
  content_admin: 30,
  ops_admin:     30,
  read_only:     10,
}

/**
 * Returns true if `actorRole` is ranked >= `minimumRole`.
 *
 * @example isRoleAtLeast('owner_admin', 'content_admin') // true
 * @example isRoleAtLeast('read_only', 'ops_admin')       // false
 */
export function isRoleAtLeast(
  actorRole: AdminRole,
  minimumRole: AdminRole
): boolean {
  return ROLE_RANK[actorRole] >= ROLE_RANK[minimumRole]
}

// ─── Permission keys ─────────────────────────────────────────────────────────

export type PermissionKey =
  | 'can_edit_cms'               // Edit draft CMS pages
  | 'can_publish_cms'            // Publish / rollback CMS pages
  | 'can_edit_branding'          // Change tenant logo, colors, name
  | 'can_manage_students'        // Create / edit / suspend students
  | 'can_manage_fees'            // Record fee payments, installments
  | 'can_manage_exams'           // Create exams, enter marks
  | 'can_manage_attendance'      // Record attendance
  | 'can_manage_timetable'       // Edit timetable slots
  | 'can_manage_resources'       // Upload / delete study resources
  | 'can_manage_announcements'   // Post announcements
  | 'can_manage_admins'          // Create / disable admin accounts (owner_admin+)
  | 'can_view_audit_logs'        // Read audit_logs
  | 'can_reset_admin_passwords'  // Trigger admin password resets (superadmin only by default)
  | 'can_reset_student_passwords'// Trigger student password resets

// ─── Role → default permission set ───────────────────────────────────────────

const ROLE_DEFAULT_PERMISSIONS: Record<AdminRole, PermissionKey[]> = {
  superadmin: [
    'can_edit_cms', 'can_publish_cms', 'can_edit_branding',
    'can_manage_students', 'can_manage_fees', 'can_manage_exams',
    'can_manage_attendance', 'can_manage_timetable', 'can_manage_resources',
    'can_manage_announcements', 'can_manage_admins', 'can_view_audit_logs',
    'can_reset_admin_passwords', 'can_reset_student_passwords',
  ],
  owner_admin: [
    'can_edit_cms', 'can_publish_cms', 'can_edit_branding',
    'can_manage_students', 'can_manage_fees', 'can_manage_exams',
    'can_manage_attendance', 'can_manage_timetable', 'can_manage_resources',
    'can_manage_announcements', 'can_manage_admins',
    'can_reset_student_passwords', 'can_view_audit_logs',
  ],
  content_admin: [
    'can_edit_cms', 'can_publish_cms',
    'can_manage_announcements',
  ],
  ops_admin: [
    'can_manage_students', 'can_manage_fees', 'can_manage_exams',
    'can_manage_attendance', 'can_manage_timetable', 'can_manage_resources',
    'can_manage_announcements', 'can_reset_student_passwords',
  ],
  read_only: [],
}

/**
 * Check if an admin has a specific permission, accounting for JSON overrides.
 *
 * `permissionsOverride` is the `permissions` JSONB column from the admins row.
 * An explicit `true` grants the key; explicit `false` revokes it.
 * If the key is absent from the override, role defaults apply.
 *
 * @example
 * hasPermission('content_admin', 'can_manage_fees', {})                        // false
 * hasPermission('content_admin', 'can_manage_fees', { can_manage_fees: true }) // true
 * hasPermission('owner_admin',   'can_edit_cms',    { can_edit_cms: false })   // false
 */
export function hasPermission(
  role: AdminRole,
  key: PermissionKey,
  permissionsOverride: Record<string, boolean> = {}
): boolean {
  if (key in permissionsOverride) {
    return permissionsOverride[key] === true
  }
  return ROLE_DEFAULT_PERMISSIONS[role]?.includes(key) ?? false
}

/**
 * Returns every resolved permission for an admin (defaults merged with overrides).
 * Useful for sending a permission map to the client without exposing role logic.
 */
export function resolvePermissions(
  role: AdminRole,
  permissionsOverride: Record<string, boolean> = {}
): Record<PermissionKey, boolean> {
  const allKeys: PermissionKey[] = [
    'can_edit_cms', 'can_publish_cms', 'can_edit_branding',
    'can_manage_students', 'can_manage_fees', 'can_manage_exams',
    'can_manage_attendance', 'can_manage_timetable', 'can_manage_resources',
    'can_manage_announcements', 'can_manage_admins', 'can_view_audit_logs',
    'can_reset_admin_passwords', 'can_reset_student_passwords',
  ]
  return Object.fromEntries(
    allKeys.map(k => [k, hasPermission(role, k, permissionsOverride)])
  ) as Record<PermissionKey, boolean>
}

/**
 * Who can reset whose credentials.
 * Rule: you may only reset roles BELOW you in the hierarchy.
 */
export function canResetCredentials(
  actorRole: AdminRole,
  targetRole: AdminRole | 'student'
): boolean {
  if (targetRole === 'student') {
    return isRoleAtLeast(actorRole, 'ops_admin')
  }
  return ROLE_RANK[actorRole] > ROLE_RANK[targetRole as AdminRole]
}

/**
 * Returns true if `actorRole` is allowed to assign `targetRole` to another admin.
 * You can only assign roles strictly below your own rank.
 */
export function canAssignRole(
  actorRole: AdminRole,
  targetRole: AdminRole
): boolean {
  return ROLE_RANK[actorRole] > ROLE_RANK[targetRole]
}

/** The full permission list a role starts with, as stored in admins.permissions. */
export function rolePermissions(role: AdminRole): Record<PermissionKey, boolean> {
  return resolvePermissions(role)
}

export { ROLE_DEFAULT_PERMISSIONS }
