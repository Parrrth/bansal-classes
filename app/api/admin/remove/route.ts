// app/api/admin/remove/route.ts
// Super admin removes an admin's access
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function DELETE(request: NextRequest) {
  try {
    const { adminId } = await request.json() // admins.id (not auth_user_id)

    if (!adminId) {
      return NextResponse.json({ error: 'adminId is required.' }, { status: 400 })
    }

    // 1. Verify caller is super_admin
    const cookieStore = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll()              { return cookieStore.getAll() },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          },
        },
      }
    )

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })

    const { data: callerAdmin } = await supabase
      .from('admins')
      .select('role')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    if (!callerAdmin || callerAdmin.role !== 'super_admin') {
      return NextResponse.json({ error: 'Only super admins can remove admins.' }, { status: 403 })
    }

    // 2. Get the admin's auth_user_id before deleting
    const adminServiceClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )

    const { data: targetAdmin } = await adminServiceClient
      .from('admins')
      .select('auth_user_id, role')
      .eq('id', adminId)
      .maybeSingle()

    if (!targetAdmin) {
      return NextResponse.json({ error: 'Admin not found.' }, { status: 404 })
    }
    if (targetAdmin.role === 'super_admin') {
      return NextResponse.json({ error: 'Cannot remove a super admin.' }, { status: 403 })
    }

    // 3. Delete from admins table & disable auth user
    await adminServiceClient.from('admins').delete().eq('id', adminId)
    await adminServiceClient.auth.admin.deleteUser(targetAdmin.auth_user_id)

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Remove admin error:', err)
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 })
  }
}
