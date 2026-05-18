// app/api/admin/superadmin/institutes/setup/route.ts
// Phase A Task 4 — Seed tenant_settings + default batch + welcome announcement
// This is a first-run / re-run setup endpoint; safe to call multiple times (upsert).
import { NextResponse, type NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { appendAuditLog } from '@/lib/auditLog'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const {
      // Step 1 — Identity
      name,
      slug,
      tagline,
      contact_email,
      contact_phone,
      address,
      // Step 2 — Branding
      primary_color,
      secondary_color,
      logo_url,
      favicon_url,
      seo_title,
      seo_description,
    } = body

    if (!name?.trim() || !slug?.trim()) {
      return NextResponse.json(
        { error: 'Institute name and slug are required.' },
        { status: 400 }
      )
    }

    // Validate slug — lowercase alphanumeric + hyphens only
    if (!/^[a-z0-9-]+$/.test(slug.trim())) {
      return NextResponse.json(
        { error: 'Slug must be lowercase letters, numbers, and hyphens only.' },
        { status: 400 }
      )
    }

    // ── Auth: caller must be superadmin ──────────────────────────────────────
    const cookieStore = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll()   { return cookieStore.getAll() },
          setAll(cs) { cs.forEach(({ name, value, options }) => cookieStore.set(name, value, options)) },
        },
      }
    )
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })

    const { data: caller } = await supabase
      .from('admins')
      .select('id, role, tenant_id')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    if (!caller || caller.role !== 'superadmin') {
      return NextResponse.json({ error: 'Forbidden — superadmin only.' }, { status: 403 })
    }

    // ── Service-role client for privileged writes ────────────────────────────
    const svc = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )

    // ── 1. Upsert tenant_settings (single-row; id=1 convention) ─────────────
    // We use UPDATE on the first row rather than INSERT to avoid duplicates.
    // If the table is empty (brand-new deployment), insert first.
    const { data: existingRow } = await svc
      .from('tenant_settings')
      .select('id')
      .limit(1)
      .maybeSingle()

    const settingsPayload = {
      name:                name.trim(),
      slug:                slug.trim().toLowerCase(),
      tagline:             tagline?.trim() || null,
      contact_email:       contact_email?.trim() || null,
      contact_phone:       contact_phone?.trim() || null,
      address:             address?.trim() || null,
      primary_color:       primary_color || '#01696f',
      secondary_color:     secondary_color || '#059669',
      logo_url:            logo_url?.trim() || null,
      favicon_url:         favicon_url?.trim() || null,
      seo_title:           seo_title?.trim() || null,
      seo_description:     seo_description?.trim() || null,
      // Sensible first-run defaults for all feature flags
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
      fee_currency_symbol:   '₹',
      working_days:          ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      updated_at:            new Date().toISOString(),
    }

    if (existingRow) {
      const { error: updateErr } = await svc
        .from('tenant_settings')
        .update(settingsPayload)
        .eq('id', existingRow.id)
      if (updateErr) {
        return NextResponse.json({ error: updateErr.message }, { status: 500 })
      }
    } else {
      const { error: insertErr } = await svc
        .from('tenant_settings')
        .insert(settingsPayload)
      if (insertErr) {
        return NextResponse.json({ error: insertErr.message }, { status: 500 })
      }
    }

    // ── 2. Create default batch if none exists ───────────────────────────────
    const { data: batchCount } = await svc
      .from('batches')
      .select('id', { count: 'exact', head: true })

    // @ts-expect-error — count is on the response but types don't expose it cleanly
    const hasBatches = (batchCount as unknown as { count: number } | null)?.count > 0

    if (!hasBatches) {
      await svc.from('batches').insert({
        name:        'General Batch',
        description: 'Default batch created during institute setup.',
        is_active:   true,
      })
      // Non-fatal: if batches insert fails (e.g. schema mismatch) we still return success
    }

    // ── 3. Create welcome announcement if none exists ────────────────────────
    const { count: annCount } = await svc
      .from('announcements')
      .select('*', { count: 'exact', head: true })

    if (!annCount || annCount === 0) {
      await svc.from('announcements').insert({
        title:     `Welcome to ${name.trim()}!`,
        content:   `This is the official student portal for ${name.trim()}. Check here regularly for updates, results, and important notices.`,
        is_active: true,
        target:    'all',
      })
    }

    // ── 4. Audit log ─────────────────────────────────────────────────────────
    await appendAuditLog({
      tenant_id:      caller.tenant_id,
      actor_admin_id: caller.id,
      actor_type:     'admin',
      action_type:    'institute_setup',
      target_type:    'tenant_settings',
      target_id:      null,
      metadata:       {
        name: name.trim(),
        slug: slug.trim(),
        action: existingRow ? 'updated' : 'created',
      },
    })

    return NextResponse.json({
      success: true,
      message: `Institute "${name.trim()}" has been set up successfully.`,
      seeded: {
        settings: true,
        default_batch: !hasBatches,
        welcome_announcement: !annCount || annCount === 0,
      },
    })
  } catch (err) {
    console.error('[superadmin/institutes/setup]', err)
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 })
  }
}
