// app/api/admin/grievances/route.ts
// Admin-only: list all grievances (GET) or update status (PATCH)
// FIX: added authentication + tenant_id scoping (previously unauthenticated,
//      returned all grievances across every tenant).
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(req: NextRequest) {
  const supabase = await createClient()

  // ── Auth: require authenticated admin ─────────────────────────────────────
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: adminRow } = await supabase
    .from('admins')
    .select('id, tenant_id')
    .eq('auth_user_id', user.id)
    .maybeSingle()
  if (!adminRow) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { searchParams } = new URL(req.url)
  const status   = searchParams.get('status')
  const category = searchParams.get('category')

  let query = supabase
    .from('grievances')
    .select(`
      id, category, subject, description, status,
      admin_reply, admin_replied_at, created_at, student_id,
      students!inner(name, student_code, batches(name))
    `)
    .eq('tenant_id', adminRow.tenant_id)
    .order('created_at', { ascending: false })

  if (status   && status   !== 'all') query = query.eq('status',   status)
  if (category && category !== 'all') query = query.eq('category', category)

  const { data, error } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data })
}

/**
 * PATCH /api/admin/grievances
 * Body: { id, status, admin_reply? }
 * Updates status and optionally saves admin reply with timestamp.
 */
export async function PATCH(req: NextRequest) {
  const supabase = await createClient()

  // ── Auth ───────────────────────────────────────────────────────────────────
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: adminRow } = await supabase
    .from('admins')
    .select('id, tenant_id')
    .eq('auth_user_id', user.id)
    .maybeSingle()
  if (!adminRow) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  let body: { id?: string; status?: string; admin_reply?: string }
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }

  const { id, status, admin_reply } = body
  if (!id || !status) return NextResponse.json({ error: 'Missing required fields: id, status' }, { status: 400 })

  const updates: Record<string, unknown> = { status }
  if (typeof admin_reply === 'string') {
    updates.admin_reply      = admin_reply.trim()
    updates.admin_replied_at = new Date().toISOString()
  }

  const { error } = await supabase
    .from('grievances')
    .update(updates)
    .eq('id', id)
    .eq('tenant_id', adminRow.tenant_id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}

/**
 * GET /api/admin/grievances/count (alias — returns open count as JSON)
 * Used as a lightweight badge polling endpoint.
 */
export async function HEAD() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return new NextResponse(null, { status: 401 })

  const { data: adminRow } = await supabase
    .from('admins')
    .select('id, tenant_id')
    .eq('auth_user_id', user.id)
    .maybeSingle()
  if (!adminRow) return new NextResponse(null, { status: 403 })

  const { count, error } = await supabase
    .from('grievances')
    .select('id', { count: 'exact', head: true })
    .eq('tenant_id', adminRow.tenant_id)
    .eq('status', 'open')
  if (error) return new NextResponse(null, { status: 500 })
  return new NextResponse(null, {
    status: 200,
    headers: { 'X-Open-Count': String(count ?? 0) },
  })
}