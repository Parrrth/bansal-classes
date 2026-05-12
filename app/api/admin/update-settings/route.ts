import { NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { createClient } from '@supabase/supabase-js'

// Service-role client — bypasses RLS, used only after admin is verified
function createServiceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}

export async function GET() {
  try {
    const serviceClient = createServiceClient()
    const { data, error } = await serviceClient
      .from('tenant_settings')
      .select('*')
      .single()

    if (error) {
      console.error('[settings GET] error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
    return NextResponse.json(data)
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('[settings GET] unexpected:', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function PUT(req: Request) {
  try {
    // 1. Verify admin session using the user client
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

    const serviceClient = createServiceClient()

    const { data: adminRow } = await serviceClient
      .from('admins')
      .select('id')
      .eq('auth_user_id', user.id)
      .single()

    if (!adminRow) {
      return NextResponse.json({ error: 'Not authorized' }, { status: 403 })
    }

    // 2. Parse body — exclude fields that should not be updated
    const body = await req.json()
    const {
      id,
      created_at,
      updated_at,
      slug, // slug should not change after setup
      ...updateFields
    } = body

    if (!id) {
      return NextResponse.json({ error: 'Missing settings id' }, { status: 400 })
    }

    // 3. Update using service client (bypasses RLS)
    const { data, error } = await serviceClient
      .from('tenant_settings')
      .update({ ...updateFields, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single()

    if (error) {
      console.error('[settings PUT] update error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json(data)
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('[settings PUT] unexpected:', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}