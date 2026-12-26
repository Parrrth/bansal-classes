// app/api/admin/cms/upload-image/route.ts
// POST /api/admin/cms/upload-image
// Handles image uploads originating inside the Website CMS block editor.
// Every upload is tracked in cms_assets so admins have a full media library.
//
// Storage layout:
//   institute-assets/cms-images/<tenantId>/<uuid>.<ext>
// Each upload gets a unique uuid path so multiple images per page/block
// never collide. Old images are NOT auto-deleted here (blocks may share URLs
// across versions) — GC can be done later via the cms_assets admin UI.
//
// Auth: requires content_admin role or above.

import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient }       from '@/lib/supabase/server'
import { requirePermission }               from '@/lib/requireAdmin'

const BUCKET = 'institute-assets'

const ALLOWED_MIME = [
  'image/png', 'image/jpeg', 'image/jpg',
  'image/webp', 'image/gif', 'image/svg+xml',
]
const MAX_BYTES = 5 * 1024 * 1024   // 5 MB — more generous than branding assets

function randomId(): string {
  // crypto.randomUUID() is available in all modern Node / Edge runtimes
  return crypto.randomUUID()
}

export async function POST(req: NextRequest) {
  // ── Auth ──────────────────────────────────────────────────────────────────
  const { admin, error: authErr } = await requirePermission('can_edit_cms')
  if (authErr || !admin)
    return NextResponse.json({ error: authErr ?? 'Unauthorized' }, { status: 403 })

  const tenantId = admin.tenant_id
  if (!tenantId)
    return NextResponse.json({ error: 'Admin has no tenant' }, { status: 400 })

  // ── Parse multipart form ──────────────────────────────────────────────────
  let formData: FormData
  try {
    formData = await req.formData()
  } catch {
    return NextResponse.json({ error: 'Invalid multipart body' }, { status: 400 })
  }

  const file   = formData.get('file')    as File   | null
  const pageId = (formData.get('page_id') as string) || null   // optional context

  if (!file)
    return NextResponse.json({ error: 'No file provided' }, { status: 400 })

  if (!ALLOWED_MIME.includes(file.type))
    return NextResponse.json({ error: `Unsupported type: ${file.type}` }, { status: 400 })

  if (file.size > MAX_BYTES)
    return NextResponse.json({ error: 'File too large (max 5 MB)' }, { status: 400 })

  // ── Build unique storage path ─────────────────────────────────────────────
  const ext         = (file.name.split('.').pop() ?? 'png').toLowerCase()
  const uid         = randomId()
  const storagePath = `cms-images/${tenantId}/${uid}.${ext}`
  const buffer      = Buffer.from(await file.arrayBuffer())

  // ── Upload to Supabase Storage ────────────────────────────────────────────
  const serviceClient = createServiceClient()

  const { data: uploadData, error: uploadErr } = await serviceClient.storage
    .from(BUCKET)
    .upload(storagePath, buffer, {
      contentType:  file.type,
      upsert:       false,      // unique uuid path — never collides
      cacheControl: '31536000', // 1-year CDN cache for immutable content images
    })

  if (uploadErr) {
    console.error('[cms/upload-image] storage error:', uploadErr)
    return NextResponse.json({ error: uploadErr.message }, { status: 500 })
  }

  // ── Get public URL ────────────────────────────────────────────────────────
  const { data: urlData } = serviceClient.storage
    .from(BUCKET)
    .getPublicUrl(uploadData.path)
  const publicUrl = urlData.publicUrl

  // ── Track in cms_assets ───────────────────────────────────────────────────
  // alt_text stores the page_id context so the media library can filter by page.
  const { error: assetErr } = await serviceClient
    .from('cms_assets')
    .insert({
      tenant_id:    tenantId,
      storage_path: uploadData.path,
      public_url:   publicUrl,
      file_name:    file.name,
      mime_type:    file.type,
      file_size_kb: Math.round(file.size / 1024),
      uploaded_by:  admin.id,
      alt_text:     pageId ? `page:${pageId}` : null,
    })

  if (assetErr) {
    // Non-fatal: image is uploaded and usable even if tracking fails.
    console.warn('[cms/upload-image] cms_assets insert failed (non-fatal):', assetErr.message)
  }

  return NextResponse.json({ url: publicUrl })
}
