import { NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

// Full allowlist of every field the admin can update via Settings UI
const ALLOWED_FIELDS = [
  // Tab 1 — Identity
  'name', 'logo_url', 'favicon_url', 'tagline', 'about_text',
  // Tab 2 — Branding
  'primary_color', 'secondary_color', 'custom_css',
  // Tab 3 — Student Portal & Landing
  'student_login_message', 'student_portal_notice',
  'marquee_text', 'marquee_enabled',
  'admission_open', 'admission_form_url',
  'results_visibility',
  'landing_page_enabled',
  'landing_hero_title', 'landing_hero_subtitle', 'landing_hero_cta_text',
  'landing_features_json', 'testimonials_json',
  // Tab 4 — Contact & Social
  'address', 'phone', 'email', 'website', 'footer_text',
  'instagram_url', 'youtube_url', 'facebook_url', 'whatsapp_number',
  // Tab 5 — Academic
  'academic_year', 'timezone', 'working_days',
  'fee_currency', 'fee_currency_symbol',
  'allow_student_self_register',
  // Tab 6 — Feature Flags
  'feature_timetable', 'feature_exams', 'feature_resources',
  'feature_announcements', 'feature_attendance', 'feature_fees',
  // Tab 7 — System
  'maintenance_mode', 'maintenance_message',
] as const

// GET /api/admin/settings — fetch current tenant settings
export async function GET() {
  try {
    const supabase = await createClient()

    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Verify admin
    const { data: admin } = await supabase
      .from('admins')
      .select('id')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    if (!admin) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Use service client to bypass RLS on tenant_settings
    const service = createServiceClient()
    const { data, error } = await service
      .from('tenant_settings')
      .select('*')
      .maybeSingle()

    if (error) throw error
    return NextResponse.json(data)
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('[GET /api/admin/settings]', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

// PUT /api/admin/settings — update tenant settings (admin only)
export async function PUT(req: Request) {
  try {
    const supabase = await createClient()

    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Verify admin
    const { data: admin } = await supabase
      .from('admins')
      .select('id')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    if (!admin) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = await req.json()
    const { id } = body

    if (!id) {
      return NextResponse.json({ error: 'Missing id in request body' }, { status: 400 })
    }

    // Build safe patch — only allow whitelisted fields
    const patch: Record<string, unknown> = {}
    for (const field of ALLOWED_FIELDS) {
      if (field in body) patch[field] = body[field]
    }
    patch.updated_at = new Date().toISOString()

    if (Object.keys(patch).length === 1) {
      return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 })
    }

    // Use service client to bypass RLS on tenant_settings
    const service = createServiceClient()
    const { data, error } = await service
      .from('tenant_settings')
      .update(patch)
      .eq('id', id)
      .select()
      .single()

    if (error) {
      console.error('[PUT /api/admin/settings] Supabase error:', error)
      return NextResponse.json({ error: error.message, code: error.code }, { status: 500 })
    }

    return NextResponse.json(data)
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('[PUT /api/admin/settings]', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
