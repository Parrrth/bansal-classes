import { NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

const ALLOWED_FIELDS = [
  'name', 'logo_url', 'favicon_url', 'tagline', 'about_text',
  'primary_color', 'secondary_color', 'custom_css',
  'student_login_message', 'student_portal_notice',
  'marquee_text', 'marquee_enabled',
  'admission_open', 'admission_form_url',
  'results_visibility',
  'landing_page_enabled',
  'landing_hero_title', 'landing_hero_subtitle', 'landing_hero_cta_text',
  'landing_features_json', 'testimonials_json',
  'address', 'phone', 'email', 'website', 'footer_text',
  'instagram_url', 'youtube_url', 'facebook_url', 'whatsapp_number',
  'academic_year', 'timezone', 'working_days',
  'fee_currency', 'fee_currency_symbol',
  'allow_student_self_register',
  'feature_timetable', 'feature_exams', 'feature_resources',
  'feature_announcements', 'feature_attendance', 'feature_fees',
  'maintenance_mode', 'maintenance_message',
] as const

export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { data: admin } = await supabase
      .from('admins').select('id').eq('auth_user_id', user.id).maybeSingle()
    if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    const service = createServiceClient()
    const { data, error } = await service.from('tenant_settings').select('*').maybeSingle()
    if (error) throw error

    // If no row exists yet, return safe defaults — PUT will upsert on first save
    if (!data) {
      return NextResponse.json({
        id: null,
        name: '',
        slug: '',
        primary_color: '#01696f',
        secondary_color: '#059669',
        feature_timetable: true,
        feature_exams: true,
        feature_resources: true,
        feature_announcements: true,
        feature_attendance: true,
        feature_fees: true,
        maintenance_mode: false,
        landing_page_enabled: true,
        landing_hero_cta_text: 'Student Login',
        marquee_enabled: false,
        admission_open: false,
        allow_student_self_register: false,
        results_visibility: 'students-only',
        timezone: 'Asia/Kolkata',
        fee_currency: 'INR',
        fee_currency_symbol: '₹',
        working_days: ['Mon','Tue','Wed','Thu','Fri','Sat'],
      })
    }

    return NextResponse.json(data)
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('[GET /api/admin/settings]', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function PUT(req: Request) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { data: admin } = await supabase
      .from('admins').select('id').eq('auth_user_id', user.id).maybeSingle()
    if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    const body = await req.json()

    // Build safe patch
    const patch: Record<string, unknown> = {}
    for (const field of ALLOWED_FIELDS) {
      if (field in body) patch[field] = body[field]
    }
    patch.updated_at = new Date().toISOString()

    if (Object.keys(patch).length === 1) {
      return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 })
    }

    const service = createServiceClient()

    // Check if a row already exists
    const { data: existing } = await service
      .from('tenant_settings').select('id').maybeSingle()

    let data, error

    if (existing?.id) {
      // Row exists — UPDATE by id
      ;({ data, error } = await service
        .from('tenant_settings')
        .update(patch)
        .eq('id', existing.id)
        .select()
        .single())
    } else {
      // No row yet — INSERT the first row (service role bypasses RLS)
      ;({ data, error } = await service
        .from('tenant_settings')
        .insert({ ...patch })
        .select()
        .single())
    }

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
