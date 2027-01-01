// lib/requireAdmin.ts
// Role-aware admin guard for API routes and Server Components.
// Returns the full admin row so routes can check role + permissions.
//
// FIX (Batch 2): The admins self-lookup now uses the SERVICE ROLE client
// so that RLS policies on the admins table never block the lookup.
// Previously the anon-key client was used here, which caused superadmin
// users (and any admin whose RLS row-filter returned no rows) to get
// "Forbidden: not an admin" — manifesting as "this page could not load"
// on /admin/superadmin. The service role is safe here because:
//   (a) we have already authenticated the user via supabase.auth.getUser()
//   (b) we are only fetching the caller's own row (filtered by auth_user_id)
//   (c) this code runs server-side only — never exposed to the browser.

import { createServerClient } from '@supabase/ssr'
import { createClient }       from '@supabase/supabase-js'
import { cookies }            from 'next/headers'
import { NextRequest }        from 'next/server'
import { hasPermission, type AdminRole, type PermissionKey } from './rbac'
import { createServiceClient } from './supabase/server'
import { featureBlocked, instituteInactive } from './tenantAccess'
import type { FeatureKey } from './features'

export type AdminRecord = {
  id:           string
  auth_user_id: string
  name:         string | null
  email:        string | null
  role:         AdminRole
  tenant_id:    string | null
  is_active:    boolean
  permissions:  Record<string, boolean>
  must_change_password: boolean
}

export type RequireAdminResult =
  | { admin: AdminRecord; supabase: ReturnType<typeof createServerClient>; error: null }
  | { admin: null;        supabase: ReturnType<typeof createServerClient>; error: string }

/**
 * Use in any API route or Server Component that requires admin authentication.
 * Returns the full admin row including role and permission overrides.
 */
export async function requireAdmin(_req?: NextRequest): Promise<RequireAdminResult> {
  const cookieStore = await cookies()

  // Anon-key client — only used for auth.getUser() so the session cookie
  // is validated server-side (never trust getSession() alone).
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return cookieStore.getAll() },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch { /* Server Component — safe to ignore */ }
        },
      },
    }
  )

  const { data: { user }, error: authError } = await supabase.auth.getUser()

  if (authError || !user) {
    return { admin: null, supabase, error: 'Unauthorized' }
  }

  // ── Service role client for the DB lookup ────────────────────────────────
  // Using service role here bypasses RLS on the admins table.
  // This is intentional and safe: we are only fetching the row that belongs
  // to the already-authenticated user (auth_user_id = user.id).
  // Without this, RLS tenant_id filters can silently return null for
  // cross-tenant admins (superadmin) or during onboarding before a
  // tenant_id is assigned, causing a false "not an admin" 403.
  const svc = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )

  const { data: adminRow, error: lookupError } = await svc
    .from('admins')
    .select('id, auth_user_id, name, email, role, tenant_id, is_active, permissions, must_change_password')
    .eq('auth_user_id', user.id)
    .maybeSingle()

  if (lookupError) console.error('[requireAdmin]', lookupError.message)
  if (!adminRow) {
    return { admin: null, supabase, error: 'Forbidden: not an admin' }
  }

  if (!adminRow.is_active) {
    return { admin: null, supabase, error: 'Forbidden: account suspended' }
  }

  if (await instituteInactive(svc, adminRow.tenant_id)) {
    return { admin: null, supabase, error: 'Forbidden: institute inactive' }
  }

  // A temporary password opens nothing but the page that replaces it (/account/password)
  if (adminRow.must_change_password) {
    return { admin: null, supabase, error: 'Forbidden: choose your own password first' }
  }

  return { admin: adminRow as AdminRecord, supabase, error: null }
}

/**
 * Shorthand guard that also enforces a minimum role.
 * Returns 403 error string if role is insufficient.
 */
export async function requireRole(
  minimumRole: AdminRole,
  req?: NextRequest
): Promise<RequireAdminResult> {
  const result = await requireAdmin(req)
  if (result.error || !result.admin) return result

  const { isRoleAtLeast } = await import('./rbac')
  if (!isRoleAtLeast(result.admin.role, minimumRole)) {
    return {
      admin: null,
      supabase: result.supabase,
      error: `Forbidden: requires ${minimumRole} or higher`,
    }
  }

  return result
}

/**
 * The people who run the platform, listed in the platform_owners table. Only they create institutes
 * and superadmins. A superadmin is the head of one institute and never sees another.
 */
export async function isPlatformOwner(admin: Pick<AdminRecord, 'id'>): Promise<boolean> {
  const { data, error } = await createServiceClient()
    .from('platform_owners').select('admin_id').eq('admin_id', admin.id).maybeSingle()
  if (error) console.error('[isPlatformOwner]', error.message)
  return !!data
}

/** Guard for platform owners. `status` is ready to use in the response. */
export async function requirePlatformOwner():
  Promise<{ admin: AdminRecord; error: null; status: 200 } | { admin: null; error: string; status: 401 | 403 }> {
  const { admin, error } = await requireAdmin()
  if (!admin) return { admin: null, error: error ?? 'Unauthorized', status: error === 'Unauthorized' ? 401 : 403 }
  if (!(await isPlatformOwner(admin))) return { admin: null, error: 'Only the platform team can do this.', status: 403 }
  return { admin, error: null, status: 200 }
}

/** Permissions that belong to a feature an institute can switch off. */
const PERMISSION_FEATURE: Partial<Record<PermissionKey, FeatureKey>> = {
  can_manage_fees: 'fees', can_manage_exams: 'exams', can_manage_attendance: 'attendance',
  can_manage_timetable: 'timetable', can_manage_resources: 'resources', can_manage_announcements: 'announcements',
}

/**
 * Guard for a single permission (role default plus any per-admin change).
 * `status` is ready to use in the response: 401 signed out, 403 not allowed.
 */
export async function requirePermission(
  key: PermissionKey,
  req?: NextRequest
): Promise<{ admin: AdminRecord; error: null; status: 200 } | { admin: null; error: string; status: 401 | 403 }> {
  const { admin, error } = await requireAdmin(req)
  if (!admin) {
    return { admin: null, error: error ?? 'Unauthorized', status: error === 'Unauthorized' ? 401 : 403 }
  }
  if (!hasPermission(admin.role, key, admin.permissions ?? {})) {
    return { admin: null, error: 'You do not have permission to do this. Ask your superadmin for access.', status: 403 }
  }
  const feature = PERMISSION_FEATURE[key]
  if (feature) {
    const svc = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } })
    const blocked = await featureBlocked(svc, admin.tenant_id, feature)
    if (blocked) return { admin: null, error: blocked.error, status: 403 }
  }
  return { admin, error: null, status: 200 }
}
