import { NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { createClient } from '@supabase/supabase-js'

function createServiceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}

// ─── Field type maps ──────────────────────────────────────────────────────────
// Any field NOT in these lists is treated as plain text and passed as-is.

const DATE_FIELDS    = new Set(['admission_deadline'])
const BOOLEAN_FIELDS = new Set([
  'admission_open', 'allow_student_self_register',
  'feature_announcements', 'feature_attendance', 'feature_exams',
  'feature_fees', 'feature_resources', 'feature_timetable',
  'landing_page_enabled', 'maintenance_mode', 'marquee_enabled',
  'onboarding_completed', 'show_admission_form',
])
const INTEGER_FIELDS = new Set(['onboarding_step'])
const JSONB_FIELDS   = new Set([
  'landing_features_json', 'testimonials_json',
  'admission_open_batches', 'social_links', 'feature_flags',
])
const ARRAY_FIELDS   = new Set(['working_days'])

// Read-only fields that must never be updated via this route.
const READONLY_FIELDS = new Set(['id', 'created_at', 'updated_at', 'slug'])

/**
 * Sanitises a raw settings body so every value matches its Postgres column
 * type. Empty strings are converted to NULL for non-text typed columns,
 * preventing "invalid input syntax for type date" and similar cast errors.
 */
function sanitiseSettings(raw: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {}

  for (const [key, value] of Object.entries(raw)) {
    // Drop read-only fields
    if (READONLY_FIELDS.has(key)) continue

    if (DATE_FIELDS.has(key)) {
      // "" or null/undefined -> NULL; otherwise keep the YYYY-MM-DD string
      out[key] = (value === '' || value === null || value === undefined) ? null : value
      continue
    }

    if (BOOLEAN_FIELDS.has(key)) {
      // Coerce to real boolean; undefined/null/"" -> false
      out[key] = value === true || value === 'true'
      continue
    }

    if (INTEGER_FIELDS.has(key)) {
      // "" or NaN -> NULL
      if (value === '' || value === null || value === undefined) {
        out[key] = null
      } else {
        const n = Number(value)
        out[key] = isNaN(n) ? null : n
      }
      continue
    }

    if (JSONB_FIELDS.has(key)) {
      if (value === null || value === undefined || value === '') {
        out[key] = null
      } else if (typeof value === 'string') {
        // Try to parse; on failure set null to avoid Postgres rejecting bad JSON
        try { out[key] = JSON.parse(value) } catch { out[key] = null }
      } else {
        // Already an object/array — pass through directly
        out[key] = value
      }
      continue
    }

    if (ARRAY_FIELDS.has(key)) {
      if (Array.isArray(value)) {
        out[key] = value
      } else if (typeof value === 'string' && value !== '') {
        try { const p = JSON.parse(value); out[key] = Array.isArray(p) ? p : [] } catch { out[key] = [] }
      } else {
        out[key] = []
      }
      continue
    }

    // Default: plain text — pass through as-is
    out[key] = value
  }

  return out
}

export async function GET() {
  try {
    const serviceClient = createServiceClient()
    const { data, error } = await serviceClient
      .from('tenant_settings')
      .select('*')
      .single()

    if (error) {
      console.error('[settings GET] error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
    return NextResponse.json(data)
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('[settings GET] unexpected:', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function PUT(req: Request) {
  try {
    // 1. Verify admin session
    const cookieStore = await cookies()
    const userClient = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() { return cookieStore.getAll() },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          },
        },
      }
    )

    const { data: { user }, error: authError } = await userClient.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    const serviceClient = createServiceClient()

    const { data: adminRow } = await serviceClient
      .from('admins')
      .select('id')
      .eq('auth_user_id', user.id)
      .single()

    if (!adminRow) {
      return NextResponse.json({ error: 'Not authorized' }, { status: 403 })
    }

    // 2. Parse + sanitise
    const body = await req.json()
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
    }

    const id = body.id
    if (!id) {
      return NextResponse.json({ error: 'Missing settings id.' }, { status: 400 })
    }

    const updateFields = sanitiseSettings(body as Record<string, unknown>)

    // 3. Update
    const { data, error } = await serviceClient
      .from('tenant_settings')
      .update({ ...updateFields, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single()

    if (error) {
      console.error('[settings PUT] update error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json(data)
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('[settings PUT] unexpected:', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
