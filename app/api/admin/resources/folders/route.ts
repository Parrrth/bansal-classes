// app/api/admin/resources/folders/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { createClient as createServerClient } from '@/lib/supabase/server'

const adminSupabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
)

async function verifyAdmin(serverClient: ReturnType<typeof createServerClient>) {
  const { data: { user } } = await serverClient.auth.getUser()
  if (!user) return null
  const { data } = await serverClient.from('admins').select('id').eq('auth_user_id', user.id).single()
  return data ? user : null
}

// POST: create folder
export async function POST(req: NextRequest) {
  const serverClient = createServerClient()
  const user = await verifyAdmin(serverClient)
  if (!user) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const body = await req.json()
  const { error, data } = await adminSupabase
    .from('resource_folders')
    .insert({ name: body.name, type: body.type, batch_id: body.batch_id || null })
    .select('id, name, type, batch_id')
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ folder: data })
}

// PATCH: rename folder
export async function PATCH(req: NextRequest) {
  const serverClient = createServerClient()
  const user = await verifyAdmin(serverClient)
  if (!user) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { id, name } = await req.json()
  const { error } = await adminSupabase
    .from('resource_folders').update({ name }).eq('id', id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}

// DELETE: remove folder
export async function DELETE(req: NextRequest) {
  const serverClient = createServerClient()
  const user = await verifyAdmin(serverClient)
  if (!user) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { id } = await req.json()
  // Null out folder_id on files that belong to this folder
  await adminSupabase.from('resources').update({ folder_id: null }).eq('folder_id', id)
  const { error } = await adminSupabase.from('resource_folders').delete().eq('id', id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}
