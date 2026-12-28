// app/api/admin/superadmin/institutes/setup/route.ts
// Superadmin only. Creates a NEW institute with a default batch and a welcome announcement.
// It never changes an existing institute; those are edited in Settings.
import { NextResponse, type NextRequest } from 'next/server'
import { requireRole } from '@/lib/requireAdmin'
import { createServiceClient } from '@/lib/supabase/server'
import { appendAuditLog } from '@/lib/auditLog'
import { rootDomain, slugProblem } from '@/lib/publicTenant'
import { instituteUrl } from '@/lib/tenantConfig'

const UNIQUE_VIOLATION = '23505'

export async function POST(request: NextRequest) {
  try {
    const { admin: caller, error: authError } = await requireRole('superadmin', request)
    if (!caller) return NextResponse.json({ error: authError }, { status: authError === 'Unauthorized' ? 401 : 403 })

    const body = await request.json().catch(() => ({})) as Record<string, unknown>
    const text = (key: string) => (typeof body[key] === 'string' && (body[key] as string).trim()) || null

    const name = text('name')
    const slug = text('slug')?.toLowerCase()
    if (!name || !slug) {
      return NextResponse.json({ error: 'Institute name and web address are required.' }, { status: 400 })
    }
    const problem = slugProblem(slug)
    if (problem) return NextResponse.json({ error: problem }, { status: 400 })

    const service = createServiceClient()
    const taken = NextResponse.json(
      { error: `The web address "${slug}" is already used by another institute. Please choose another.` }, { status: 409 })

    const { data: existing, error: lookupError } = await service
      .from('tenant_settings').select('id').eq('slug', slug).limit(1)
    if (lookupError) return NextResponse.json({ error: lookupError.message }, { status: 500 })
    if (existing.length > 0) return taken

    // ── 1. The institute ─────────────────────────────────────────────────────
    const { data: institute, error: insertError } = await service
      .from('tenant_settings')
      .insert({
        name,
        slug,
        tagline:             text('tagline'),
        contact_email:       text('contact_email'),
        contact_phone:       text('contact_phone'),
        address:             text('address'),
        primary_color:       text('primary_color') ?? '#01696f',
        secondary_color:     text('secondary_color') ?? '#059669',
        logo_url:            text('logo_url'),
        favicon_url:         text('favicon_url'),
        seo_title:           text('seo_title'),
        seo_description:     text('seo_description'),
        feature_timetable:     true,
        feature_exams:         true,
        feature_resources:     true,
        feature_announcements: true,
        feature_attendance:    true,
        feature_fees:          true,
        landing_page_enabled:  true,
        landing_hero_cta_text: 'Student Login',
        marquee_enabled:       false,
        admission_open:        false,
        allow_student_self_register: false,
        results_visibility:    'students-only',
        maintenance_mode:      false,
        timezone:              'Asia/Kolkata',
        fee_currency:          'INR',
        fee_currency_symbol:   '\u20b9',
        working_days:          ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      })
      .select('id')
      .single()
    if (insertError) {
      // Two people picked the same address at the same moment
      if (insertError.code === UNIQUE_VIOLATION) return taken
      return NextResponse.json({ error: insertError.message }, { status: 500 })
    }

    // ── 2. Starter content. Easy to add by hand, so a failure does not undo the institute ──
    const [batch, announcement] = await Promise.all([
      service.from('batches').insert({
        name:        'General Batch',
        description: 'Default batch created during institute setup.',
        is_active:   true,
        tenant_id:   institute.id,
      }),
      service.from('announcements').insert({
        title:       `Welcome to ${name}!`,
        body:        `This is the official student portal for ${name}. Check here regularly for updates, results, and important notices.`,
        target_role: 'all',
        created_by:  caller.id,
        tenant_id:   institute.id,
        is_draft:    false,
        publish_at:  new Date().toISOString(),
      }),
    ])
    if (batch.error) console.error('[institutes/setup] batch:', batch.error.message)
    if (announcement.error) console.error('[institutes/setup] announcement:', announcement.error.message)

    // ── 3. Audit log ─────────────────────────────────────────────────────────
    await appendAuditLog({
      tenant_id:      institute.id,
      actor_admin_id: caller.id,
      actor_type:     'superadmin',
      action_type:    'institute_setup',
      target_type:    'tenant_settings',
      target_id:      institute.id,
      metadata:       { name, slug, action: 'created' },
    })

    return NextResponse.json({
      success: true,
      id: institute.id,
      url: rootDomain() ? instituteUrl(slug) : null,
      seeded: { default_batch: !batch.error, welcome_announcement: !announcement.error },
    }, { status: 201 })
  } catch (err) {
    console.error('[superadmin/institutes/setup]', err)
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 })
  }
}
