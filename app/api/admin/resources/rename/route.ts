// app/api/admin/resources/rename/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { requirePermission } from '@/lib/requireAdmin'

const adminSupabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
)

export async function PATCH(req: NextRequest) {
  const { admin: adminRow, error: authError, status: authStatus } = await requirePermission('can_manage_resources')
  if (!adminRow) return NextResponse.json({ error: authError }, { status: authStatus })

  const { id, title } = await req.json()
  const { error } = await adminSupabase
    .from('resources')
    .update({ title })
    .eq('id', id)
    .eq('tenant_id', adminRow.tenant_id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}
