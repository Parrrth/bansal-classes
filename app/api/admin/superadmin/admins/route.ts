// app/api/admin/superadmin/admins/route.ts
// Step 10 — Superadmin: list ALL admins across the tenant
// Only superadmin may call this endpoint.
import { NextResponse, type NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

async function getCallerAdmin() {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll()              { return cookieStore.getAll() },
        setAll(cs)            { cs.forEach(({ name, value, options }) => cookieStore.set(name, value, options)) },
      },
    }
  )
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized', status: 401, caller: null }

  const { data: caller } = await supabase
    .from('admins')
    .select('id, role, tenant_id, is_active')
    .eq('auth_user_id', user.id)
    .maybeSingle()

  if (!caller || caller.role !== 'superadmin') {
    return { error: 'Forbidden — superadmin only.', status: 403, caller: null }
  }
  return { error: null, status: 200, caller }
}

const svc = () =>
  createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )

export async function GET() {
  const { error, status, caller } = await getCallerAdmin()
  if (error || !caller) return NextResponse.json({ error }, { status })

  const { data, error: dbErr } = await svc()
    .from('admins')
    .select(
      'id, name, email, role, is_active, created_at, last_role_changed_at, last_login_at'
    )
    .eq('tenant_id', caller.tenant_id)
    .order('created_at', { ascending: false })

  if (dbErr) return NextResponse.json({ error: dbErr.message }, { status: 500 })
  return NextResponse.json(data ?? [])
}
