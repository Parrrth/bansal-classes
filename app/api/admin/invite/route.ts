// app/api/admin/invite/route.ts
// Super admin invites a new admin — sends them a magic link to set password
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function POST(request: NextRequest) {
  try {
    const { name, email, role = 'admin' } = await request.json()

    if (!name || !email) {
      return NextResponse.json({ error: 'Name and email are required.' }, { status: 400 })
    }

    // 1. Verify the caller is a super_admin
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
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })
    }

    const { data: callerAdmin } = await supabase
      .from('admins')
      .select('role')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    if (!callerAdmin || callerAdmin.role !== 'super_admin') {
      return NextResponse.json({ error: 'Only super admins can invite new admins.' }, { status: 403 })
    }

    // 2. Use service-role client to create the auth user & send invite
    const adminClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )

    const { data: newUser, error: inviteError } = await adminClient.auth.admin.inviteUserByEmail(
      email,
      { redirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/reset-password` }
    )

    if (inviteError || !newUser.user) {
      return NextResponse.json({ error: inviteError?.message ?? 'Failed to send invite.' }, { status: 500 })
    }

    // 3. Insert into admins table
    const { error: insertError } = await adminClient
      .from('admins')
      .insert({ auth_user_id: newUser.user.id, name, email, role })

    if (insertError) {
      return NextResponse.json({ error: insertError.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, message: `Invite sent to ${email}` })
  } catch (err) {
    console.error('Invite error:', err)
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 })
  }
}
