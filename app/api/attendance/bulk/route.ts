// app/api/attendance/bulk/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { requirePermission } from '@/lib/requireAdmin'
import { ownsAll } from '@/lib/tenantAccess'
import { dayName, workingDays } from '@/lib/workingDays'
import { createClient } from '@supabase/supabase-js'

const service = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
)

export async function POST(req: NextRequest) {
  const { admin, error: authError, status: authStatus } = await requirePermission('can_manage_attendance', req)
  if (!admin) return NextResponse.json({ error: authError }, { status: authStatus })

  const { records } = await req.json()
  if (!Array.isArray(records) || records.length === 0) {
    return NextResponse.json({ error: 'records[] required' }, { status: 400 })
  }

  const studentIds = records.map((r: { student_id: string }) => r.student_id)
  const batchIds = records.map((r: { batch_id?: string | null }) => r.batch_id).filter(Boolean) as string[]
  if (!(await ownsAll(service, 'students', studentIds, admin.tenant_id)) || !(await ownsAll(service, 'batches', batchIds, admin.tenant_id)))
    return NextResponse.json({ error: 'Batch or student not found in your institute.' }, { status: 404 })

  const { data: settings } = await service.from('tenant_settings').select('working_days').eq('id', admin.tenant_id!).maybeSingle()
  const days = workingDays(settings?.working_days)
  const holiday = records.find((r: { date: string }) => !days.includes(dayName(r.date)))
  if (holiday)
    return NextResponse.json({ error: `${dayName(holiday.date)} is not a working day. Change it in Settings → Academic.` }, { status: 400 })

  // Stamp tenant_id from the caller and enforce 'default' fallback for idempotency
  const rows = records.map((r: {
    student_id: string
    date: string
    lecture_slot?: string | null
    subject?: string | null
    batch_id?: string | null
    status: string
  }) => ({
    student_id: r.student_id,
    date: r.date,
    // FIX: Using 'default' explicitly prevents NULL distinctiveness bugs in Postgres upserts
    lecture_slot: r.lecture_slot || 'default',
    subject: r.subject ?? null,
    batch_id: r.batch_id ?? null,
    status: r.status,
    tenant_id: admin.tenant_id,
  }))

  const { error } = await service
    .from('attendance')
    .upsert(rows, {
      onConflict: 'student_id,date,lecture_slot',
      ignoreDuplicates: false,
    })

  if (error) {
    console.error('[bulk-attendance] Upsert error:', error.message)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ ok: true, count: rows.length })
}