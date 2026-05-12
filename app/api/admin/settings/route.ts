import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

// GET /api/admin/settings — fetch current tenant settings
export async function GET() {
  try {
    const supabase = await createClient()

    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Verify admin
    const { data: admin } = await supabase
      .from('admins')
      .select('id')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    if (!admin) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const { data, error } = await supabase
      .from('tenant_settings')
      .select('*')
      .maybeSingle()

    if (error) throw error
    return NextResponse.json(data)
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('[GET /api/admin/settings]', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

// PUT /api/admin/settings — update tenant settings (admin only)
export async function PUT(req: Request) {
  try {
    const supabase = await createClient()

    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Verify admin
    const { data: admin } = await supabase
      .from('admins')
      .select('id')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    if (!admin) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = await req.json()

    // Strip read-only / non-updatable fields
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { id, created_at, updated_at, slug, ...patch } = body

    if (!id) {
      return NextResponse.json({ error: 'Missing id in request body' }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('tenant_settings')
      .update(patch)
      .eq('id', id)
      .select()
      .single()

    if (error) {
      console.error('[PUT /api/admin/settings] Supabase error:', error)
      return NextResponse.json({ error: error.message, code: error.code }, { status: 500 })
    }

    return NextResponse.json(data)
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('[PUT /api/admin/settings]', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
