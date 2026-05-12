import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

/**
 * POST /api/admin/upload-logo
 * Accepts multipart/form-data with:
 *   - file: the image file
 *   - type: 'logo' | 'favicon'
 * Returns: { url: string } — public URL of the uploaded file
 */
export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data: admin } = await supabase
      .from('admins')
      .select('id')
      .eq('auth_user_id', user.id)
      .maybeSingle()
    if (!admin) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const formData = await req.formData()
    const file = formData.get('file') as File | null
    const type = (formData.get('type') as string) ?? 'logo'

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }

    // Validate file type
    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml', 'image/x-icon']
    if (!allowed.includes(file.type)) {
      return NextResponse.json({ error: 'Invalid file type. Use PNG, JPG, WEBP, SVG, or ICO.' }, { status: 400 })
    }

    // Max 2MB
    if (file.size > 2 * 1024 * 1024) {
      return NextResponse.json({ error: 'File too large. Max 2MB.' }, { status: 400 })
    }

    const ext = file.name.split('.').pop() ?? 'png'
    const path = `institute/${type}-${Date.now()}.${ext}`

    const service = createServiceClient()
    const { error: uploadError } = await service.storage
      .from('institute-assets')
      .upload(path, file, {
        contentType: file.type,
        upsert: true,
      })

    if (uploadError) {
      console.error('[upload-logo] Storage error:', uploadError)
      return NextResponse.json({ error: uploadError.message }, { status: 500 })
    }

    const { data: { publicUrl } } = service.storage
      .from('institute-assets')
      .getPublicUrl(path)

    return NextResponse.json({ url: publicUrl })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('[POST /api/admin/upload-logo]', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
