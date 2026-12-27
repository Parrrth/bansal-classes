// app/api/admin/save-attendance/route.ts
// Live attendance table unique constraint: (student_id, date, lecture_slot)
import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { appendAuditLog } from '@/lib/auditLog'
import { requirePermission } from '@/lib/requireAdmin'
import { ownsAll } from '@/lib/tenantAccess'
import { dayName, workingDays } from '@/lib/workingDays'

export async function POST(req: NextRequest) {
  const { admin: adminRow, error: authError, status: authStatus } = await requirePermission('can_manage_attendance')
  if (!adminRow) return NextResponse.json({ error: authError }, { status: authStatus })

  const { batch_id, date, subject, lecture_slot, records } = await req.json()

  if (!batch_id || !date || !Array.isArray(records) || records.length === 0)
    return NextResponse.json({ error: 'batch_id, date and records are required' }, { status: 400 })

  const service = createServiceClient()

  if (!(await ownsAll(service, 'batches', [batch_id], adminRow.tenant_id)) ||
      !(await ownsAll(service, 'students', records.map((r: { student_id: string }) => r.student_id), adminRow.tenant_id)))
    return NextResponse.json({ error: 'Batch or student not found in your institute.' }, { status: 404 })

  const { data: settings } = await service.from('tenant_settings').select('working_days').eq('id', adminRow.tenant_id!).maybeSingle()
  if (!workingDays(settings?.working_days).includes(dayName(date)))
    return NextResponse.json({ error: `${dayName(date)} is not a working day. Change it in Settings → Academic.` }, { status: 400 })

  const rows = records.map((r: { student_id: string; status: string }) => ({
    student_id:   r.student_id,
    batch_id,
    date,
    subject:      subject || null,
    lecture_slot: lecture_slot || null,
    status:       r.status,
    tenant_id:    adminRow.tenant_id,
  }))

  // Conflict key matches live unique constraint: (student_id, date, lecture_slot)
  const { error } = await service
    .from('attendance')
    .upsert(rows, { onConflict: 'student_id,date,lecture_slot' })

  if (error)
    return NextResponse.json({ error: error.message }, { status: 500 })

  // ── Audit log ──────────────────────────────────────────────────────
  const presentCount = records.filter((r: { status: string }) => r.status === 'present').length
  const absentCount  = records.filter((r: { status: string }) => r.status === 'absent').length

  void appendAuditLog({
    tenant_id:      adminRow.tenant_id,
    actor_admin_id: adminRow.id,
    action_type:    'attendance_bulk_marked',
    target_type:    'batch',
    target_id:      batch_id,
    target_label:   `Attendance for ${date}`,
    metadata: {
      date,
      batch_id,
      subject:      subject ?? null,
      lecture_slot: lecture_slot ?? null,
      total:        records.length,
      present:      presentCount,
      absent:       absentCount,
    },
    ip_address: req.headers.get('x-forwarded-for') ?? req.headers.get('x-real-ip') ?? undefined,
    user_agent: req.headers.get('user-agent') ?? undefined,
  })

  return NextResponse.json({ success: true, count: rows.length })
}
