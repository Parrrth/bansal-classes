// app/api/admin/import-students/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { appendAuditLog } from '@/lib/auditLog'
import { requirePermission } from '@/lib/requireAdmin'
import { existingStudentIds } from '@/lib/studentImport'

export async function POST(req: NextRequest) {

  // Auth check
  const { admin: adminRow, error: authError, status: authStatus } = await requirePermission('can_manage_students')
  if (!adminRow) return NextResponse.json({ error: authError }, { status: authStatus })

  const service = createServiceClient()

  const body = await req.json()
  const { rows, mode } = body as {
    rows: Record<string, string>[]
    mode: 'append' | 'replace'
  }

  if (!rows || !Array.isArray(rows) || rows.length === 0)
    return NextResponse.json({ error: 'No rows provided' }, { status: 400 })

  // Load all batches for name → id lookup — scoped to admin's tenant
  const { data: batches } = await service
    .from('batches')
    .select('id, name')
    .eq('tenant_id', adminRow.tenant_id)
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
      tenant_id:        adminRow.tenant_id,
      name:             row.name.trim(),
      student_code:     row.student_code?.trim() || null,
      batch_id,
      admission_date,
      phone:            row.phone?.trim() || null,
      gender:           row.gender?.trim() || null,
      dob,
      address:          row.address?.trim() || null,
      class_level:      row.class_level?.trim() ? parseInt(row.class_level.trim(), 10) : null,
      stream:           row.stream?.trim() || null,
      school_name:      row.school_name?.trim() || null,
      account_status:   'ACTIVE',
      is_active:        true,
      is_login_enabled: false,
    })
  })

  if (errors.length > 0)
    return NextResponse.json({ error: 'Validation errors', details: errors }, { status: 422 })

  // Replace mode: delete only this tenant's students (never cross-tenant)
  if (mode === 'replace') {
    const { error: delErr } = await service
      .from('students')
      .delete()
      .eq('tenant_id', adminRow.tenant_id)
    if (delErr) return NextResponse.json({ error: delErr.message }, { status: 500 })
  }

  // Update this institute's students whose code is already known, insert the rest
  let ids: Map<string, string>
  try {
    ids = await existingStudentIds(service, adminRow.tenant_id!, toUpsert.map(r => String(r.student_code ?? '')))
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Import failed.' }, { status: 500 })
  }
  const isKnown = (r: Record<string, unknown>) => ids.has(String(r.student_code ?? ''))
  const known   = toUpsert.filter(isKnown).map(r => ({ ...r, id: ids.get(String(r.student_code)) }))
  const fresh   = toUpsert.filter(r => !isKnown(r))

  let inserted = 0

  if (known.length > 0) {
    const { error: uErr, data: uData } = await service
      .from('students')
      .upsert(known, { onConflict: 'id' })
      .select('id')
    if (uErr) return NextResponse.json({ error: uErr.message }, { status: 500 })
    inserted += (uData ?? []).length
  }

  if (fresh.length > 0) {
    const { error: iErr, data: iData } = await service
      .from('students')
      .insert(fresh)
      .select('id')
    if (iErr) return NextResponse.json({ error: iErr.message }, { status: 500 })
    inserted += (iData ?? []).length
  }

  // ── Audit log ──────────────────────────────────────────────────────────
  void appendAuditLog({
    tenant_id:      adminRow.tenant_id,
    actor_admin_id: adminRow.id,
    action_type:    'student_csv_imported',
    target_type:    'students',
    target_label:   `CSV import (${mode})`,
    metadata: {
      mode,
      rows_in_file:   rows.length,
      rows_imported:  inserted,
    },
    ip_address: req.headers.get('x-forwarded-for') ?? req.headers.get('x-real-ip') ?? undefined,
    user_agent: req.headers.get('user-agent') ?? undefined,
  })

  return NextResponse.json({ success: true, imported: inserted })
}
