// lib/requireAdmin.ts
// Role-aware admin guard for API routes and Server Components.
// Returns the full admin row so routes can check role + permissions.

import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextRequest } from 'next/server'
import type { AdminRole } from './rbac'

export type AdminRecord = {
  id: string
  auth_user_id: string
  name: string | null
  email: string | null
  role: AdminRole
  is_active: boolean
  permissions: Record<string, boolean>
}

export type RequireAdminResult =
  | { admin: AdminRecord; supabase: ReturnType<typeof createServerClient>; error: null }
  | { admin: null; supabase: ReturnType<typeof createServerClient>; error: string }

/**
 * Use in any API route or Server Component that requires admin authentication.
 * Returns the full admin row including role and permission overrides.
 *
 * @example
 * const { admin, supabase, error } = await requireAdmin()
 * if (error || !admin) return NextResponse.json({ error }, { status: 401 })
 */
export async function requireAdmin(_req?: NextRequest): Promise<RequireAdminResult> {
  const cookieStore = await cookies()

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

  const { data: adminRow } = await supabase
    .from('admins')
    .select('id, auth_user_id, name, email, role, is_active, permissions')
    .eq('auth_user_id', user.id)
    .maybeSingle()

  if (!adminRow) {
    return { admin: null, supabase, error: 'Forbidden: not an admin' }
  }

  if (!adminRow.is_active) {
    return { admin: null, supabase, error: 'Forbidden: account suspended' }
  }

  return { admin: adminRow as AdminRecord, supabase, error: null }
}

/**
 * Shorthand guard that also enforces a minimum role.
 * Returns 403 error string if role is insufficient.
 *
 * @example
 * const { admin, error } = await requireRole('ops_admin')
 * if (error) return NextResponse.json({ error }, { status: 403 })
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
