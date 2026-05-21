import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

function createServiceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}

export async function POST(req: Request) {
  try {
    // Verify admin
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
      .select('id, tenant_id')
      .eq('auth_user_id', user.id)
      .single()

    if (!adminRow) {
      return NextResponse.json({ error: 'Not authorized' }, { status: 403 })
    }

    // Parse file
    const formData = await req.formData()
    const file = formData.get('file') as File | null
    const type = (formData.get('type') as string) || 'asset'

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }

    // Validate file type
    const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/svg+xml', 'image/x-icon', 'image/vnd.microsoft.icon']
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json({ error: 'Invalid file type. Only images allowed.' }, { status: 400 })
    }

    // Max 2MB
    if (file.size > 2 * 1024 * 1024) {
      return NextResponse.json({ error: 'File too large. Max 2MB.' }, { status: 400 })
    }

    const ext = file.name.split('.').pop()?.toLowerCase() || 'png'
    const storagePath = `institute/${type}s/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`

    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    const { data, error } = await serviceClient.storage
      .from('institute-assets')
      .upload(storagePath, buffer, {
        contentType: file.type,
        upsert: true,
        cacheControl: '3600',
      })

    if (error) {
      console.error('[upload-asset] storage error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    const { data: urlData } = serviceClient.storage
      .from('institute-assets')
      .getPublicUrl(data.path)

    const publicUrl = urlData.publicUrl

    // ── Track asset in cms_assets table (awaited — errors must not be silent) ──
    const { error: assetErr } = await serviceClient
      .from('cms_assets')
      .insert({
        tenant_id:    adminRow.tenant_id,
        storage_path: data.path,
        public_url:   publicUrl,
        file_name:    file.name,
        mime_type:    file.type,
        file_size_kb: Math.round(file.size / 1024),
        uploaded_by:  adminRow.id,
      })

    if (assetErr) {
      // File is already in storage — log and continue but warn in response
      console.error('[upload-asset] cms_assets insert failed:', assetErr.message)
      return NextResponse.json({ url: publicUrl, warning: 'Asset uploaded but metadata tracking failed: ' + assetErr.message })
    }

    return NextResponse.json({ url: publicUrl })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('[upload-asset] unexpected:', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
