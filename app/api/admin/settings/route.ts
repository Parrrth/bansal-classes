// app/api/admin/settings/route.ts
// GET  — returns the current tenant's settings (all columns).
// PATCH — updates editable branding/config fields.
//         Requires can_edit_branding permission.

import { NextRequest, NextResponse } from 'next/server'
import { createClient }              from '@supabase/supabase-js'
import { requireAdmin }              from '@/lib/requireAdmin'
import { hasPermission }            from '@/lib/rbac'
import { appendAuditLog }           from '@/lib/auditLog'

const svc = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
)

// ─── Fields the admin is allowed to PATCH ────────────────────────────────────
// Excludes id, slug, created_at, updated_at — those are system-managed.
const EDITABLE_FIELDS = new Set([
  'name', 'tagline', 'logo_url', 'favicon_url',
  'primary_color', 'secondary_color',
  'address', 'phone', 'email', 'website',
  'footer_text', 'about_text',
  'academic_year', 'timezone',
  'student_login_message', 'student_portal_notice',
  'marquee_text', 'marquee_enabled',
  'instagram_url', 'youtube_url', 'facebook_url', 'whatsapp_number',
  'fee_currency', 'fee_currency_symbol',
  'feature_attendance', 'feature_fees', 'feature_exams',
  'feature_timetable', 'feature_resources', 'feature_announcements',
  'landing_hero_title', 'landing_hero_subtitle', 'landing_hero_cta_text',
  'landing_page_enabled', 'landing_features_json', 'testimonials_json',
  'admission_open', 'admission_form_url',
  'results_visibility',
  'maintenance_mode', 'maintenance_message',
  'allow_student_self_register',
  'working_days',
  'custom_css',
])

// ─── GET ─────────────────────────────────────────────────────────────────────

export async function GET() {
  const { admin, error } = await requireAdmin()
  if (error || !admin) {
    return NextResponse.json({ error: error ?? 'Unauthorized' }, { status: 401 })
  }

  // Superadmins may have no tenant_id — protect against that.
  if (!admin.tenant_id) {
    return NextResponse.json({ error: 'No tenant associated with this account.' }, { status: 400 })
  }

  const { data, error: fetchErr } = await svc
    .from('tenant_settings')
    .select('*')
    .eq('id', admin.tenant_id)
    .maybeSingle()

  if (fetchErr || !data) {
    return NextResponse.json({ error: 'Tenant settings not found.' }, { status: 404 })
  }

  return NextResponse.json(data)
}

// ─── PATCH ────────────────────────────────────────────────────────────────────

export async function PATCH(req: NextRequest) {
  const { admin, error } = await requireAdmin(req)
  if (error || !admin) {
    return NextResponse.json({ error: error ?? 'Unauthorized' }, { status: 401 })
  }

  if (!hasPermission(admin.role, 'can_edit_branding', admin.permissions)) {
    return NextResponse.json(
      { error: 'Forbidden: requires can_edit_branding permission.' },
      { status: 403 }
    )
  }

  if (!admin.tenant_id) {
    return NextResponse.json({ error: 'No tenant associated with this account.' }, { status: 400 })
  }

  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ error: 'Request body must be a JSON object.' }, { status: 400 })
  }

  // Filter to only editable keys
  const updates: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(body)) {
    if (EDITABLE_FIELDS.has(key)) {
      updates[key] = value
    }
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json(
      { error: 'No valid fields to update.' },
      { status: 400 }
    )
  }

  // updated_at is handled by a DB trigger — don't set it manually.
  const { data: updated, error: updateErr } = await svc
    .from('tenant_settings')
    .update(updates)
    .eq('id', admin.tenant_id)
    .select('*')
    .maybeSingle()

  if (updateErr) {
    console.error('[settings] Update failed:', updateErr.message)
    return NextResponse.json({ error: 'Failed to save settings.' }, { status: 500 })
  }

  await appendAuditLog({
    tenant_id:      admin.tenant_id,
    actor_admin_id: admin.id,
    actor_type:     admin.role === 'superadmin' ? 'superadmin' : 'admin',
    action_type:    'branding_updated',
    target_type:    'tenant_settings',
    target_id:      admin.tenant_id,
    target_label:   'Tenant Settings',
    metadata:       { fields_updated: Object.keys(updates) },
  })

  return NextResponse.json(updated)
}
