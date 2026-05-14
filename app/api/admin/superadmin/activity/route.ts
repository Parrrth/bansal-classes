// app/api/admin/superadmin/activity/route.ts
// Step 10 — Superadmin: fetch recent audit log events for admin-related actions
// Returns last 100 admin-related audit events for the tenant.
import { NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

export async function GET() {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll()   { return cookieStore.getAll() },
        setAll(cs) { cs.forEach(({ name, value, options }) => cookieStore.set(name, value, options)) },
      },
    }
  )
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })

  const { data: caller } = await supabase
    .from('admins')
    .select('id, role, tenant_id')
    .eq('auth_user_id', user.id)
    .maybeSingle()

  if (!caller || caller.role !== 'superadmin') {
    return NextResponse.json({ error: 'Forbidden.' }, { status: 403 })
  }

  const svc = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )

  // FIX: action_type values aligned with real AuditActionType union
  // FIX: filter by tenant_id (now written by appendAuditLog)
  // FIX: select `metadata` (real column), not `metadata_json`
  const ADMIN_ACTIONS = [
    'admin_created',
    'admin_suspended',
    'admin_reactivated',
    'admin_password_reset',
    'admin_role_changed',
    'permissions_changed',
    'role_changed',
    'cms_publish',
  ]

  const { data, error } = await svc
    .from('audit_logs')
    .select('id, action_type, target_type, target_id, actor_admin_id, metadata, created_at')
    .eq('tenant_id', caller.tenant_id)
    .in('action_type', ADMIN_ACTIONS)
    .order('created_at', { ascending: false })
    .limit(100)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data ?? [])
}
