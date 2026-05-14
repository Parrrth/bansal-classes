// app/api/admin/superadmin/admins/[adminId]/disable/route.ts
// Step 10 — Superadmin: suspend or re-enable an admin account
// PATCH { action: 'suspend' | 'enable' }
import { NextResponse, type NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { appendAuditLog } from '@/lib/auditLog'

type Params = { params: Promise<{ adminId: string }> }

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const { adminId } = await params
    const { action } = await request.json() // 'suspend' | 'enable'

    if (action !== 'suspend' && action !== 'enable') {
      return NextResponse.json({ error: "action must be 'suspend' or 'enable'" }, { status: 400 })
    }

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

    // Safety check: cannot suspend yourself or another superadmin
    const { data: target } = await svc
      .from('admins')
      .select('id, role, auth_user_id, tenant_id')
      .eq('id', adminId)
      .eq('tenant_id', caller.tenant_id)
      .maybeSingle()

    if (!target) return NextResponse.json({ error: 'Admin not found.' }, { status: 404 })
    if (target.auth_user_id === user.id) {
      return NextResponse.json({ error: 'You cannot suspend your own account.' }, { status: 400 })
    }
    if (target.role === 'superadmin') {
      return NextResponse.json({ error: 'Cannot suspend another superadmin.' }, { status: 403 })
    }

    const newActive = action === 'enable'

    const { error: updateErr } = await svc
      .from('admins')
      .update({ is_active: newActive })
      .eq('id', adminId)

    if (updateErr) return NextResponse.json({ error: updateErr.message }, { status: 500 })

    // Also ban/unban at the Auth level so they can't get a new session
    await svc.auth.admin.updateUserById(target.auth_user_id, {
      ban_duration: action === 'suspend' ? '876600h' : 'none',
    })

    // FIX: import from @/lib/auditLog (not @/lib/audit)
    // FIX: use snake_case param names matching AppendAuditLogInput
    // FIX: action_type values aligned with AuditActionType union
    await appendAuditLog({
      tenant_id:      caller.tenant_id,
      actor_admin_id: caller.id,
      actor_type:     'admin',
      action_type:    action === 'suspend' ? 'admin_suspended' : 'admin_reactivated',
      target_type:    'admin',
      target_id:      adminId,
      metadata:       { action },
    })

    return NextResponse.json({ success: true, is_active: newActive })
  } catch (err) {
    console.error('[superadmin/admins/disable]', err)
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 })
  }
}
