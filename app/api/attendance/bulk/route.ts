// app/api/attendance/bulk/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/requireAdmin'
import { createClient } from '@supabase/supabase-js'

const service = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
)

// Bulk attendance upsert used by legacy tools.
// Multi-tenant fix: always stamp tenant_id from the authenticated admin
// so rows are correctly isolated per tenant.
export async function POST(req: NextRequest) {
  const { admin, error: adminError } = await requireAdmin(req)
  if (adminError || !admin) {
    return NextResponse.json({ error: adminError ?? 'Unauthorized' }, { status: 403 })
  }

  const { records } = await req.json()
  // records: { student_id, date, lecture_slot, subject, batch_id, status }[]
  if (!Array.isArray(records) || records.length === 0) {
    return NextResponse.json({ error: 'records[] required' }, { status: 400 })
  }

  // Stamp tenant_id from the caller; ignore any tenant_id passed in payload.
  const rows = records.map((r: {
    student_id: string
    date: string
    lecture_slot?: string | null
    subject?: string | null
    batch_id?: string | null
    status: string
    // tenant_id (if present) is ignored in favour of admin.tenant_id
  }) => ({
    student_id: r.student_id,
    date: r.date,
    lecture_slot: r.lecture_slot ?? null,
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
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ ok: true, count: rows.length })
}
