// app/api/admin/resources/upload/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { createClient as createServerClient } from '@/lib/supabase/server'

// Service-role client — bypasses RLS, server-only
const adminSupabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
)

export async function POST(req: NextRequest) {
  // Verify the caller is an authenticated admin
  const serverClient = createServerClient()
  const { data: { user }, error: authErr } = await serverClient.auth.getUser()
  if (authErr || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  // Check admin role
  const { data: adminRow } = await serverClient
    .from('admins')
    .select('id')
    .eq('auth_user_id', user.id)
    .single()
  if (!adminRow) {
    return NextResponse.json({ error: 'Forbidden: admin only' }, { status: 403 })
  }

  const formData = await req.formData()
  const file        = formData.get('file')        as File | null
  const title       = formData.get('title')       as string
  const description = formData.get('description') as string | null
  const folder_id   = formData.get('folder_id')   as string
  const batch_id    = formData.get('batch_id')    as string | null

  if (!file || !title || !folder_id) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
  }

  const ext      = file.name.split('.').pop() ?? 'bin'
  const safeName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
  const filePath = `${folder_id}/${safeName}`

  // Upload to Storage using service role
  const arrayBuffer = await file.arrayBuffer()
  const { error: storageErr } = await adminSupabase.storage
    .from('resources')
    .upload(filePath, arrayBuffer, { contentType: file.type, upsert: false })

  if (storageErr) {
    return NextResponse.json({ error: storageErr.message }, { status: 500 })
  }

  // Insert DB record using service role
  const { data, error: dbErr } = await adminSupabase
    .from('resources')
    .insert({
      title:       title.trim(),
      description: description?.trim() || null,
      file_path:   filePath,
      file_type:   file.type || null,
      file_size:   file.size,
      folder_id,
      batch_id:    batch_id || null,
      uploaded_by: user.id,
    })
    .select('id')
    .single()

  if (dbErr) {
    // Rollback storage upload
    await adminSupabase.storage.from('resources').remove([filePath])
    return NextResponse.json({ error: dbErr.message }, { status: 500 })
  }

  return NextResponse.json({ success: true, id: data.id })
}
