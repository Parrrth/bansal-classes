// app/api/admin/students/bulk-import/route.ts
// POST /api/admin/students/bulk-import
// Body: { rows: ParsedRow[] }  (only valid rows sent from client)
// Returns: { inserted, updated, skipped, errors[] }

import { NextRequest, NextResponse } from 'next/server'
import { createClient as createServerClient } from '@/lib/supabase/server'

type IncomingRow = {
  student_code:   string
  name:           string
  login_email:    string
  batch_name?:    string
  class_level?:   string
  phone?:         string
  gender?:        string
  dob?:           string
  address?:       string
  guardian_name?:  string
  guardian_phone?: string
  school_name?:   string
  roll_number?:   string
  stream?:        string
}

export async function POST(req: NextRequest) {
  const supabase = await createServerClient()

  // ── Auth check ──────────────────────────────────────────────────────────────
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Verify admin role
  const { data: adminRow } = await supabase
    .from('admins')
    .select('id, role')
    .eq('auth_user_id', user.id)
    .single()

  if (!adminRow) {
    return NextResponse.json({ error: 'Forbidden: admin access required' }, { status: 403 })
  }

  // ── Parse body ──────────────────────────────────────────────────────────────────
  let rows: IncomingRow[]
  try {
    const body = await req.json()
    rows = body.rows
    if (!Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json({ error: 'No rows provided' }, { status: 400 })
    }
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  // ── Resolve batch names → batch IDs ───────────────────────────────────────────────
  const batchNames = [...new Set(rows.map(r => r.batch_name).filter(Boolean))] as string[]
  const batchMap: Record<string, string> = {}

  if (batchNames.length > 0) {
    const { data: batches } = await supabase
      .from('batches')
      .select('id, name')
      .in('name', batchNames)

    ;(batches ?? []).forEach((b: { id: string; name: string }) => {
      batchMap[b.name] = b.id
    })
  }

  // ── Upsert rows ───────────────────────────────────────────────────────────────────────
  let inserted = 0
  let updated  = 0
  let skipped  = 0
  const errors: { row: number; message: string }[] = []

  // Fetch existing student_codes to distinguish insert vs update
  const codes = rows.map(r => r.student_code)
  const { data: existing } = await supabase
    .from('students')
    .select('student_code')
    .in('student_code', codes)

  const existingCodes = new Set((existing ?? []).map((s: { student_code: string }) => s.student_code))

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]
    const rowNum = i + 2 // 1-based + header

    try {
      const batch_id = r.batch_name ? (batchMap[r.batch_name] ?? null) : null

      if (r.batch_name && !batch_id) {
        errors.push({ row: rowNum, message: `Batch "${r.batch_name}" not found — student imported without batch` })
      }

      const payload: Record<string, unknown> = {
        student_code:    r.student_code,
        name:            r.name,
        login_email:     r.login_email,
        batch_id:        batch_id,
        class_level:     r.class_level ? parseInt(r.class_level, 10) || null : null,
        phone:           r.phone       || null,
        gender:          r.gender      || null,
        dob:             r.dob         || null,
        address:         r.address     || null,
        guardian_name:   r.guardian_name  || null,
        guardian_phone:  r.guardian_phone || null,
        school_name:     r.school_name || null,
        roll_number:     r.roll_number || null,
        stream:          r.stream      || null,
        account_status:  'ACTIVE',
        updated_at:      new Date().toISOString(),
      }

      const { error: upsertError } = await supabase
        .from('students')
        .upsert(payload, { onConflict: 'student_code', ignoreDuplicates: false })

      if (upsertError) {
        errors.push({ row: rowNum, message: upsertError.message })
        skipped++
      } else {
        if (existingCodes.has(r.student_code)) updated++
        else inserted++
      }
    } catch (err: any) {
      errors.push({ row: rowNum, message: err?.message ?? 'Unknown error' })
      skipped++
    }
  }

  return NextResponse.json({ inserted, updated, skipped, errors })
}
