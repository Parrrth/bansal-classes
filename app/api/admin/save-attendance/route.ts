// app/api/admin/save-attendance/route.ts
// Live attendance table unique constraint: (student_id, date, lecture_slot)
import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { appendAuditLog } from '@/lib/auditLog'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: adminRow } = await supabase
    .from('admins')
    .select('id, tenant_id')
    .eq('auth_user_id', user.id)
    .maybeSingle()
  if (!adminRow)
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { batch_id, date, subject, lecture_slot, records } = await req.json()

  if (!batch_id || !date || !Array.isArray(records) || records.length === 0)
    return NextResponse.json({ error: 'batch_id, date and records are required' }, { status: 400 })

  const service = createServiceClient()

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
