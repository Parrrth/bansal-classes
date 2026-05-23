// app/api/admin/upload-logo/route.ts
// Legacy branding upload endpoint (logo / favicon).
// Now uses deterministic storage paths + old-file deletion.
// Kept separate from upload-asset for backwards compatibility.

import { NextRequest, NextResponse }                                  from 'next/server'
import { createClient, createServiceClient }                          from '@/lib/supabase/server'
import { deleteStorageFile }                                          from '@/lib/storage/deleteStorageFile'

const BUCKET = 'institute-assets'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  try {
    // ── Auth ──────────────────────────────────────────────────────────────
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user)
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const serviceClient = createServiceClient()
    const { data: admin } = await serviceClient
      .from('admins')
      .select('id, tenant_id')
      .eq('auth_user_id', user.id)
      .maybeSingle()
    if (!admin)
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    // ── Validate ──────────────────────────────────────────────────────────
    const formData = await req.formData()
    const file    = formData.get('file')    as File   | null
    const type    = (formData.get('type')   as string) ?? 'logo'   // 'logo' | 'favicon'
    const oldUrl  = (formData.get('old_url') as string) || null

    if (!file)
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })

    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml', 'image/x-icon']
    if (!allowed.includes(file.type))
      return NextResponse.json({ error: 'Invalid file type. Use PNG, JPG, WEBP, SVG, or ICO.' }, { status: 400 })
    if (file.size > 2 * 1024 * 1024)
      return NextResponse.json({ error: 'File too large. Max 2MB.' }, { status: 400 })

    // ── Deterministic path ────────────────────────────────────────────────
    // Same tenant + same type always maps to the same storage path.
    // upsert:true then truly replaces instead of creating orphans.
    const ext  = file.name.split('.').pop() ?? 'png'
    const path = `institute/${type}s/${admin.tenant_id}.${ext}`

    // ── Upload (new file first — atomic safety) ───────────────────────────
    const { error: uploadError } = await serviceClient.storage
      .from(BUCKET)
      .upload(path, file, {
        contentType: file.type,
        upsert:      true,
      })

    if (uploadError) {
      console.error('[upload-logo] Storage error:', uploadError)
      return NextResponse.json({ error: uploadError.message }, { status: 500 })
    }

    const { data: { publicUrl } } = serviceClient.storage
      .from(BUCKET)
      .getPublicUrl(path)

    // ── Delete old file (best-effort, only after successful upload) ───────
    if (oldUrl && !oldUrl.includes(path)) {
      await deleteStorageFile(BUCKET, oldUrl)
    }

    return NextResponse.json({ url: publicUrl })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('[POST /api/admin/upload-logo]', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
