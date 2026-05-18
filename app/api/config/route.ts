// app/api/config/route.ts
// Public route — no auth required. Returns safe, read-only branding config.
// Uses service client to bypass RLS so students + unauthenticated users can load branding.
import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

const SAFE_FIELDS = [
  'id', 'name', 'slug', 'logo_url', 'favicon_url', 'tagline', 'about_text',
  'address', 'phone', 'email', 'website', 'footer_text',
  // Social
  'instagram_url', 'youtube_url', 'facebook_url', 'whatsapp_number',
  'social_links',
  // Contact aliases (may exist as separate cols post-migration)
  'contact_phone', 'contact_email',
  // Branding
  'primary_color', 'secondary_color', 'accent_color', 'text_color', 'background_color',
  'custom_css',
  // SEO / OG
  'seo_title', 'seo_description', 'og_image_url',
  // Student Portal
  'student_login_message', 'student_portal_notice',
  'marquee_text', 'marquee_enabled',
  'admission_open', 'admission_form_url', 'results_visibility',
  // Landing Page
  'landing_page_enabled', 'landing_hero_title', 'landing_hero_subtitle', 'landing_hero_cta_text',
  'landing_features_json', 'testimonials_json',
  // Academic
  'academic_year', 'timezone', 'working_days',
  'fee_currency', 'fee_currency_symbol', 'allow_student_self_register',
  'date_format',
  // Feature flags (individual boolean cols)
  'feature_timetable', 'feature_exams', 'feature_resources',
  'feature_announcements', 'feature_attendance', 'feature_fees',
  // Feature flags (JSONB — new unified col)
  'feature_flags',
  // Onboarding
  'onboarding_completed', 'onboarding_step',
  // System
  'maintenance_mode', 'maintenance_message',
  // New fields from migration
  'seo_title', 'seo_description', 'og_image_url',
  'social_links', 'feature_flags',
  'contact_phone', 'contact_email',
  'accent_color', 'text_color', 'background_color',
  'date_format',
  'onboarding_completed', 'onboarding_step',
] as const

export async function GET() {
  try {
    const service = createServiceClient()
    const { data, error } = await service
      .from('tenant_settings')
      .select(SAFE_FIELDS.join(','))
      .maybeSingle()

    if (error) throw error

    if (!data) {
      // Return safe defaults if no settings row exists yet
      return NextResponse.json({
        id: null,
        name: 'Institute',
        slug: null,
        logo_url: null,
        favicon_url: null,
        tagline: null,
        about_text: null,
        address: null, phone: null, email: null, website: null, footer_text: null,
        instagram_url: null, youtube_url: null, facebook_url: null, whatsapp_number: null,
        social_links: null,
        contact_phone: null, contact_email: null,
        primary_color: '#01696f',
        secondary_color: '#059669',
        accent_color: null,
        text_color: null,
        background_color: null,
        custom_css: null,
        seo_title: null,
        seo_description: null,
        og_image_url: null,
        student_login_message: null,
        student_portal_notice: null,
        marquee_text: null,
        marquee_enabled: false,
        admission_open: false,
        admission_form_url: null,
        results_visibility: 'students-only',
        landing_page_enabled: true,
        landing_hero_title: null,
        landing_hero_subtitle: null,
        landing_hero_cta_text: 'Student Login',
        landing_features_json: [],
        testimonials_json: [],
        academic_year: null,
        timezone: 'Asia/Kolkata',
        working_days: ['Mon','Tue','Wed','Thu','Fri','Sat'],
        fee_currency: 'INR',
        fee_currency_symbol: '\u20b9',
        allow_student_self_register: false,
        date_format: 'DD/MM/YYYY',
        feature_timetable: true,
        feature_exams: true,
        feature_resources: true,
        feature_announcements: true,
        feature_attendance: true,
        feature_fees: true,
        feature_flags: null,
        onboarding_completed: false,
        onboarding_step: 0,
        maintenance_mode: false,
        maintenance_message: null,
        // New fields
        seo_title: null,
        seo_description: null,
        og_image_url: null,
        social_links: null,
        feature_flags: null,
        contact_phone: null,
        contact_email: null,
        accent_color: null,
        text_color: null,
        background_color: null,
        date_format: 'DD/MM/YYYY',
        onboarding_completed: false,
        onboarding_step: 0,
      })
    }

    return NextResponse.json(data, {
      headers: { 'Cache-Control': 'no-store' },
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('[GET /api/config]', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
