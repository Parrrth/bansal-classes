// app/api/admin/resources/delete/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { requirePermission } from '@/lib/requireAdmin'

const adminSupabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
)

export async function POST(req: NextRequest) {
  const { admin: adminRow, error: authError, status: authStatus } = await requirePermission('can_manage_resources')
  if (!adminRow) return NextResponse.json({ error: authError }, { status: authStatus })

  const { ids, file_paths } = await req.json() as { ids: string[]; file_paths: string[] }
  if (!ids?.length || !file_paths?.length) {
    return NextResponse.json({ error: 'Missing ids or file_paths' }, { status: 400 })
  }

  await adminSupabase.storage.from('resources').remove(file_paths)

  const { error } = await adminSupabase
    .from('resources')
    .delete()
    .in('id', ids)
    .eq('tenant_id', adminRow.tenant_id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ success: true })
}
