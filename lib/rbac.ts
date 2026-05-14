// lib/rbac.ts
// RBAC helpers for server-side API routes and server components.
// Never import this in client components — it would expose role logic.

export type AdminRole =
  | 'superadmin'
  | 'owner_admin'
  | 'content_admin'
  | 'ops_admin'
  | 'read_only'

// Numeric hierarchy: higher = more privileged.
const ROLE_RANK: Record<AdminRole, number> = {
  superadmin:    50,
  owner_admin:   40,
  content_admin: 30,
  ops_admin:     30,
  read_only:     10,
}

/**
 * Returns true if `actorRole` is ranked >= `minimumRole`.
 * Use for route-level access gates.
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

// ── Permission domains ────────────────────────────────────────────────────

export type PermissionKey =
  | 'can_edit_cms'           // Edit public CMS pages
  | 'can_publish_cms'        // Publish / rollback CMS pages
  | 'can_edit_branding'      // Change tenant logo, colors, name
  | 'can_manage_students'    // Create / edit / suspend students
  | 'can_manage_fees'        // Record fee payments, installments
  | 'can_manage_exams'       // Create exams, enter marks
  | 'can_manage_attendance'  // Record attendance
  | 'can_manage_timetable'   // Edit timetable slots
  | 'can_manage_resources'   // Upload / delete study resources
  | 'can_manage_announcements'  // Post announcements
  | 'can_manage_admins'      // Create / disable admin accounts
  | 'can_view_audit_logs'    // Read audit_logs table
  | 'can_reset_admin_passwords' // Trigger admin password resets
  | 'can_reset_student_passwords' // Trigger student password resets

// Default permissions granted by role (no JSON override needed).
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
 * Check if an admin has a specific permission.
 * `permissionsOverride` is the `permissions` JSONB column from the admins row —
 * it can grant or revoke keys relative to role defaults.
 *
 * @example
 * hasPermission('content_admin', 'can_manage_fees', {})          // false
 * hasPermission('content_admin', 'can_manage_fees', {can_manage_fees: true}) // true
 */
export function hasPermission(
  role: AdminRole,
  key: PermissionKey,
  permissionsOverride: Record<string, boolean> = {}
): boolean {
  // Explicit JSON override takes precedence.
  if (key in permissionsOverride) {
    return permissionsOverride[key] === true
  }
  return ROLE_DEFAULT_PERMISSIONS[role]?.includes(key) ?? false
}

/**
 * Who can reset whose credentials.
 * Returns true if `actorRole` is allowed to reset credentials for `targetRole`.
 * Rule: you can only reset credentials for roles BELOW you.
 */
export function canResetCredentials(
  actorRole: AdminRole,
  targetRole: AdminRole | 'student'
): boolean {
  if (targetRole === 'student') {
    // ops_admin, owner_admin, superadmin can reset student passwords.
    return isRoleAtLeast(actorRole, 'ops_admin')
  }
  // Admin-to-admin resets: actor must outrank target.
  return ROLE_RANK[actorRole] > ROLE_RANK[targetRole as AdminRole]
}

export { ROLE_DEFAULT_PERMISSIONS }
