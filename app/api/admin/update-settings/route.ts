/**
 * DEPRECATED — this route is kept for backwards compatibility only.
 * All new Settings UI uses PUT /api/admin/settings instead.
 * This route redirects POST calls to the new endpoint.
 */
import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: adminRow } = await supabase
    .from('admins')
    .select('id')
    .eq('auth_user_id', user.id)
    .maybeSingle()
  if (!adminRow)
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const body = await req.json()
  const { id, ...updates } = body

  if (!id) return NextResponse.json({ error: 'Missing settings id' }, { status: 400 })

  // Full allowlist — all 7 settings tabs (slug excluded — read-only)
  const allowed = [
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
  ]

  const safe: Record<string, unknown> = {}
  allowed.forEach(k => { if (k in updates) safe[k] = updates[k] })
  safe.updated_at = new Date().toISOString()

  if (Object.keys(safe).length === 1) {
    return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 })
  }

  const service = createServiceClient()
  const { data, error } = await service
    .from('tenant_settings')
    .update(safe)
    .eq('id', id)
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true, data })
}
