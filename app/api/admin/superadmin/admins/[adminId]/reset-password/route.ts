// app/api/admin/superadmin/admins/[adminId]/reset-password/route.ts
// Step 10 — Superadmin: send a password reset email to an admin
// POST — no body required.
import { NextResponse, type NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { appendAuditLog } from '@/lib/auditLog'

type Params = { params: Promise<{ adminId: string }> }

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const { adminId } = await params

    // Verify caller is superadmin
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
      return NextResponse.json({ error: 'Forbidden — superadmin only.' }, { status: 403 })
    }

    const svc = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )

    // Fetch the target admin
    const { data: target } = await svc
      .from('admins')
      .select('id, email, role, tenant_id')
      .eq('id', adminId)
      .eq('tenant_id', caller.tenant_id)
      .maybeSingle()

    if (!target || !target.email) {
      return NextResponse.json({ error: 'Admin not found or has no email.' }, { status: 404 })
    }

    // Send password reset email via Supabase Auth
    const { error: resetErr } = await svc.auth.resetPasswordForEmail(target.email, {
      redirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/portal?tab=admin&reset=1`,
    })

    if (resetErr) return NextResponse.json({ error: resetErr.message }, { status: 500 })

    // FIX: import from @/lib/auditLog, snake_case params, correct action_type
    await appendAuditLog({
      tenant_id:      caller.tenant_id,
      actor_admin_id: caller.id,
      actor_type:     'admin',
      action_type:    'admin_password_reset',
      target_type:    'admin',
      target_id:      adminId,
      metadata:       { email: target.email },
    })

    return NextResponse.json({ success: true, message: `Password reset email sent to ${target.email}.` })
  } catch (err) {
    console.error('[superadmin/admins/reset-password]', err)
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 })
  }
}
