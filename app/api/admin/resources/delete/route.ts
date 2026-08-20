// app/api/admin/resources/delete/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { createClient as createServerClient } from '@/lib/supabase/server'

const adminSupabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
)

export async function POST(req: NextRequest) {
  const serverClient = await createServerClient()
  const { data: { user }, error: authErr } = await serverClient.auth.getUser()
  if (authErr || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: adminRow } = await serverClient
    .from('admins').select('id, tenant_id').eq('auth_user_id', user.id).single()
  if (!adminRow) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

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
