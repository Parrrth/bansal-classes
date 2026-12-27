// lib/tenantConfig.ts
// Server-side only. The one place that decides which institute a request belongs to
// and which of its settings are safe to send to a browser.
import { cache } from 'react'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { getPublicTenantId } from '@/lib/publicTenant'

const SAFE_FIELDS = [
  'id', 'name', 'slug', 'logo_url', 'favicon_url', 'tagline', 'about_text',
  'address', 'phone', 'email', 'website', 'footer_text',
  'instagram_url', 'youtube_url', 'facebook_url', 'whatsapp_number', 'social_links',
  'contact_phone', 'contact_email',
  'primary_color', 'secondary_color', 'accent_color', 'text_color', 'background_color', 'custom_css',
  'seo_title', 'seo_description', 'og_image_url',
  'student_login_message', 'student_portal_notice', 'marquee_text', 'marquee_enabled',
  'admission_open', 'admission_form_url', 'show_admission_form', 'admission_closed_message',
  'results_visibility',
  'landing_page_enabled', 'landing_hero_title', 'landing_hero_subtitle',
  'landing_features_json', 'testimonials_json',
  'academic_year', 'timezone', 'language', 'working_days',
  'fee_currency', 'fee_currency_symbol', 'allow_student_self_register', 'date_format',
  'feature_timetable', 'feature_exams', 'feature_resources',
  'feature_announcements', 'feature_attendance', 'feature_fees',
  'onboarding_completed', 'onboarding_step',
  'maintenance_mode', 'maintenance_message',
] as const

const DEFAULTS: Record<string, unknown> = {
  name: 'Institute', primary_color: '#01696f', secondary_color: '#059669',
  marquee_enabled: false, admission_open: false, show_admission_form: true,
  results_visibility: 'students-only', landing_page_enabled: true,
  landing_features_json: [], testimonials_json: [], timezone: 'Asia/Kolkata',
  fee_currency: 'INR', fee_currency_symbol: '₹', allow_student_self_register: false,
  date_format: 'DD/MM/YYYY', feature_timetable: true, feature_exams: true, feature_resources: true,
  feature_announcements: true, feature_attendance: true, feature_fees: true,
  onboarding_completed: false, onboarding_step: 0, maintenance_mode: false,
}

/** Admissions close on their own once the deadline day is over (India time). */
export function admissionsOpen(s: { admission_open?: boolean | null; admission_deadline?: string | null }): boolean {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
  return !!s.admission_open && (!s.admission_deadline || s.admission_deadline >= today)
}

/** Browser-safe settings for one institute. Defaults are used when it has no row yet. */
async function loadConfig(tenantId: string | null): Promise<Record<string, unknown>> {
  const { data, error } = tenantId
    // '*' then pick, so a column missing from an older database cannot take the site down
    ? await createServiceClient().from('tenant_settings').select('*').eq('id', tenantId).maybeSingle()
    : { data: null, error: null }
  if (error) throw new Error(error.message)
  if (!data) return Object.fromEntries(SAFE_FIELDS.map(f => [f, DEFAULTS[f] ?? null]))
  return {
    ...Object.fromEntries(SAFE_FIELDS.map(f => [f, data[f] ?? null])),
    admission_open: admissionsOpen(data),
  }
}

/** Settings of the institute that owns the public website. Read once per request. */
export const getPublicConfig = cache(async () => loadConfig(await getPublicTenantId(createServiceClient())))

/** The signed-in user's institute, or the public website's when nobody is signed in. */
export async function getRequestTenantId(): Promise<string | null> {
  const service = createServiceClient()
  const { data: { user } } = await (await createClient()).auth.getUser()
  if (user) {
    const { data: admin } = await service.from('admins').select('tenant_id').eq('auth_user_id', user.id).maybeSingle()
    if (admin?.tenant_id) return admin.tenant_id
    const { data: student } = await service.from('students').select('tenant_id').eq('auth_user_id', user.id).maybeSingle()
    if (student?.tenant_id) return student.tenant_id
  }
  return getPublicTenantId(service)
}

export async function getRequestConfig() {
  return loadConfig(await getRequestTenantId())
}

/** Public address of the site, for search engines and shared links. */
export function siteUrl(): string {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL
  return (process.env.NEXT_PUBLIC_SITE_URL ?? (host ? `https://${host}` : 'http://localhost:3000')).replace(/\/$/, '')
}
