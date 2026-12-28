// app/api/admin/superadmin/admins/create/route.ts
// Step 10 — Superadmin: create a new admin account via invite email
import { NextResponse, type NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { appendAuditLog } from '@/lib/auditLog'
import { rolePermissions } from '@/lib/rbac'
import { instituteUrl } from '@/lib/tenantConfig'

const VALID_ROLES = ['owner_admin', 'content_admin', 'ops_admin', 'read_only'] as const

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { name, email, role = 'read_only', tenant_id: bodyTenantId } = body

    if (!name?.trim() || !email?.trim()) {
      return NextResponse.json({ error: 'Name and email are required.' }, { status: 400 })
    }
    if (!VALID_ROLES.includes(role)) {
      return NextResponse.json(
        { error: `Invalid role. Allowed: ${VALID_ROLES.join(', ')}` },
        { status: 400 }
      )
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
      .select('id, role, tenant_id, is_active')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    if (!caller || caller.role !== 'superadmin' || !caller.is_active) {
      return NextResponse.json({ error: 'Forbidden — superadmin only.' }, { status: 403 })
    }

    // The institute picked in the form, otherwise the superadmin's own
    const resolvedTenantId: string | null = bodyTenantId || caller.tenant_id
    if (!resolvedTenantId) {
      return NextResponse.json({ error: 'Choose which institute this admin belongs to.' }, { status: 400 })
    }

    const svc = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )

    const { data: institute } = await svc
      .from('tenant_settings').select('slug').eq('id', resolvedTenantId).maybeSingle()
    if (!institute) return NextResponse.json({ error: 'That institute was not found.' }, { status: 400 })

    // Invite the user via email (they set their own password via the link)
    const { data: invited, error: inviteErr } = await svc.auth.admin.inviteUserByEmail(
      email.trim(),
      { redirectTo: `${instituteUrl(institute.slug)}/portal?tab=admin&invited=1` }
    )
    if (inviteErr || !invited.user) {
      return NextResponse.json(
        { error: inviteErr?.message ?? 'Failed to send invitation email.' },
        { status: 500 }
      )
    }

    const { error: insertErr } = await svc
      .from('admins')
      .insert({
        auth_user_id: invited.user.id,
        tenant_id:    resolvedTenantId,   // always a real UUID — never NULL
        name:         name.trim(),
        email:        email.trim().toLowerCase(),
        role,
        is_active:    true,
        permissions:  rolePermissions(role),
      })

    if (insertErr) {
      return NextResponse.json({ error: insertErr.message }, { status: 500 })
    }

    await appendAuditLog({
      tenant_id:      resolvedTenantId,
      actor_admin_id: caller.id,
      actor_type:     'admin',
      action_type:    'admin_created',
      target_type:    'admin',
      target_id:      invited.user.id,
      metadata:       { name, email, role },
    })

    return NextResponse.json({ success: true, message: `Invite sent to ${email}.` })
  } catch (err) {
    console.error('[superadmin/admins/create]', err)
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 })
  }
}
