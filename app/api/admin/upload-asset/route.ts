// app/api/admin/upload-asset/route.ts
// Handles branding asset uploads: logo, favicon, og_image, etc.
//
// REPLACE STRATEGY (production-safe):
//   1. Accept new file + type + optional old_url
//   2. Build a DETERMINISTIC storage path (tenant_id/type.ext) so the same
//      logical slot always maps to the same path — upsert truly overwrites.
//   3. Upload new file with upsert:true
//   4. On success: delete the old file from storage (best-effort, non-blocking)
//   5. On upload failure: return error, old file untouched (atomic safety)
//   6. Track every upload in cms_assets for audit trail

import { NextResponse }                                               from 'next/server'
import { createClient as createServerUserClient, createServiceClient } from '@/lib/supabase/server'
import { deleteStorageFile }                                          from '@/lib/storage/deleteStorageFile'

const BUCKET = 'institute-assets'

// Map asset type → deterministic subfolder
const TYPE_FOLDER: Record<string, string> = {
  logo:     'logos',
  favicon:  'favicons',
  og_image: 'og',
  banner:   'banners',
}

export async function POST(req: Request) {
  try {
    // ── Auth ──────────────────────────────────────────────────────────────
    const userClient = await createServerUserClient()
    const { data: { user }, error: authError } = await userClient.auth.getUser()
    if (authError || !user)
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })

    const serviceClient = createServiceClient()
    const { data: adminRow } = await serviceClient
      .from('admins')
      .select('id, tenant_id')
      .eq('auth_user_id', user.id)
      .single()
    if (!adminRow)
      return NextResponse.json({ error: 'Not authorized' }, { status: 403 })

    // ── Validate input ────────────────────────────────────────────────────
    const formData = await req.formData()
    const file     = formData.get('file')    as File   | null
    const type     = (formData.get('type')   as string) || 'asset'
    const oldUrl   = (formData.get('old_url') as string) || null   // previous URL to delete

    if (!file)
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })

    const allowedTypes = [
      'image/png', 'image/jpeg', 'image/jpg', 'image/webp',
      'image/svg+xml', 'image/x-icon', 'image/vnd.microsoft.icon',
    ]
    if (!allowedTypes.includes(file.type))
      return NextResponse.json({ error: 'Invalid file type. Only images allowed.' }, { status: 400 })
    if (file.size > 2 * 1024 * 1024)
      return NextResponse.json({ error: 'File too large. Max 2MB.' }, { status: 400 })

    // ── Deterministic storage path ────────────────────────────────────────
    // e.g.  institute/logos/<tenantId>.png
    // Same tenant + same type always maps to the same slot.
    // upsert:true then truly overwrites instead of accumulating orphans.
    const ext        = file.name.split('.').pop()?.toLowerCase() || 'png'
    const folder     = TYPE_FOLDER[type] ?? `${type}s`
    const storagePath = `institute/${folder}/${adminRow.tenant_id}.${ext}`
    const buffer      = Buffer.from(await file.arrayBuffer())

    // ── Upload new file first (atomic safety: old file untouched until success)
    const { data: uploadData, error: uploadError } = await serviceClient.storage
      .from(BUCKET)
      .upload(storagePath, buffer, {
        contentType: file.type,
        upsert:      true,      // deterministic path → actual overwrite
        cacheControl: '3600',
      })

    if (uploadError) {
      console.error('[upload-asset] storage error:', uploadError)
      return NextResponse.json({ error: uploadError.message }, { status: 500 })
    }

    // ── Get public URL ────────────────────────────────────────────────────
    const { data: urlData } = serviceClient.storage
      .from(BUCKET)
      .getPublicUrl(uploadData.path)
    const publicUrl = urlData.publicUrl

    // ── Delete old file (best-effort, after successful upload) ────────────
    // Only delete if old_url is different from the new path (edge case: same
    // type but different extension — old .jpg replaced by new .png).
    if (oldUrl && !oldUrl.includes(storagePath)) {
      await deleteStorageFile(BUCKET, oldUrl)
    }

    // ── Track in cms_assets (non-blocking — upload already succeeded) ─────
    const { error: assetErr } = await serviceClient
      .from('cms_assets')
      .insert({
        tenant_id:    adminRow.tenant_id,
        storage_path: uploadData.path,
        public_url:   publicUrl,
        file_name:    file.name,
        mime_type:    file.type,
        file_size_kb: Math.round(file.size / 1024),
        uploaded_by:  adminRow.id,
      })

    if (assetErr) {
      console.warn('[upload-asset] cms_assets tracking failed (non-fatal):', assetErr.message)
    }

    return NextResponse.json({ url: publicUrl })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('[upload-asset] unexpected:', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
