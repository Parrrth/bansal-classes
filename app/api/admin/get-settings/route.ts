import { NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { createClient } from '@supabase/supabase-js'

// Service-role client — bypasses RLS, used only after auth is verified
function createServiceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}

export async function GET() {
  try {
    // 1. Verify the session using the user (anon-key) client
    const cookieStore = await cookies()
    const userClient = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() { return cookieStore.getAll() },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options)
            })
          },
        },
      }
    )

    const { data: { user }, error: authError } = await userClient.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    // 2. Use service-role client to look up admins row (bypasses RLS)
    const serviceClient = createServiceClient()

    const { data: adminRow } = await serviceClient
      .from('admins')
      .select('id, role, is_active')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    if (!adminRow || adminRow.is_active === false) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // 3. Fetch tenant settings — use .limit(1) + order to safely handle
    //    edge cases where duplicate rows exist (avoids 406 from .single())
    const { data, error } = await serviceClient
      .from('tenant_settings')
      .select('*')
      .order('created_at', { ascending: true })
      .limit(1)

    if (error) {
      console.error('[get-settings] DB error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    if (!data || data.length === 0) {
      console.error('[get-settings] No tenant_settings row found — table is empty')
      return NextResponse.json(
        { error: 'Settings not initialised. Please contact your system administrator.' },
        { status: 404 }
      )
    }

    return NextResponse.json(data[0])
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('[get-settings] unexpected:', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
