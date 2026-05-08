// app/api/admin/import-students/route.ts
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (cookiesToSet) => {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          )
        },
      },
    }
  )

  // Auth check
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { data: adminRow } = await supabase.from('admins').select('id').eq('auth_user_id', user.id).maybeSingle()
  if (!adminRow) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const body = await req.json()
  const { rows, mode } = body as {
    rows: Record<string, string>[]
    mode: 'append' | 'replace'
  }

  if (!rows || !Array.isArray(rows) || rows.length === 0)
    return NextResponse.json({ error: 'No rows provided' }, { status: 400 })

  // Load all batches for name → id lookup
  const { data: batches } = await supabase.from('batches').select('id, name')
  const batchMap: Record<string, string> = {}
  ;(batches ?? []).forEach((b: { id: string; name: string }) => {
    batchMap[b.name.trim().toLowerCase()] = b.id
  })

  const REQUIRED = ['name']
  const errors: string[] = []
  const toUpsert: Record<string, unknown>[] = []

  rows.forEach((row, idx) => {
    const rowNum = idx + 2 // +2 because row 1 is header
    for (const col of REQUIRED) {
      if (!row[col]?.trim()) {
        errors.push(`Row ${rowNum}: "${col}" is required`)
        return
      }
    }

    let batch_id: string | null = null
    if (row.batch_name?.trim()) {
      batch_id = batchMap[row.batch_name.trim().toLowerCase()] ?? null
      if (!batch_id) {
        errors.push(`Row ${rowNum}: batch "${row.batch_name}" not found — create it first`)
        return
      }
    }

    const admission_date = row.admission_date?.trim()
      ? row.admission_date.trim()
      : new Date().toISOString().split('T')[0]

    const dob = row.dob?.trim() || null

    toUpsert.push({
      name: row.name.trim(),
      student_code: row.student_code?.trim() || null,
      batch_id,
      admission_date,
      phone: row.phone?.trim() || null,
      gender: row.gender?.trim() || null,
      dob: dob,
      address: row.address?.trim() || null,
      class_level: row.class_level?.trim() ? parseInt(row.class_level.trim(), 10) : null,
      stream: row.stream?.trim() || null,
      school_name: row.school_name?.trim() || null,
      account_status: 'ACTIVE',
      is_active: true,
      is_login_enabled: false,
    })
  })

  if (errors.length > 0)
    return NextResponse.json({ error: 'Validation errors', details: errors }, { status: 422 })

  // Replace mode: delete all existing students first
  if (mode === 'replace') {
    const { error: delErr } = await supabase.from('students').delete().neq('id', '00000000-0000-0000-0000-000000000000')
    if (delErr) return NextResponse.json({ error: delErr.message }, { status: 500 })
  }

  // Upsert by student_code (if provided), else plain insert
  const withCode = toUpsert.filter(r => r.student_code)
  const withoutCode = toUpsert.filter(r => !r.student_code)

  let inserted = 0

  if (withCode.length > 0) {
    const { error: uErr, data: uData } = await supabase
      .from('students')
      .upsert(withCode, { onConflict: 'student_code', ignoreDuplicates: false })
      .select('id')
    if (uErr) return NextResponse.json({ error: uErr.message }, { status: 500 })
    inserted += (uData ?? []).length
  }

  if (withoutCode.length > 0) {
    const { error: iErr, data: iData } = await supabase
      .from('students')
      .insert(withoutCode)
      .select('id')
    if (iErr) return NextResponse.json({ error: iErr.message }, { status: 500 })
    inserted += (iData ?? []).length
  }

  return NextResponse.json({ success: true, imported: inserted })
}
