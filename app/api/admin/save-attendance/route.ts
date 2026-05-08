// app/api/admin/save-attendance/route.ts
// Live attendance table unique constraint: (student_id, date, lecture_slot)
import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: adminRow } = await supabase
    .from('admins')
    .select('id')
    .eq('auth_user_id', user.id)
    .maybeSingle()
  if (!adminRow)
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { batch_id, date, subject, lecture_slot, records } = await req.json()

  if (!batch_id || !date || !Array.isArray(records) || records.length === 0)
    return NextResponse.json({ error: 'batch_id, date and records are required' }, { status: 400 })

  const service = createServiceClient()

  const rows = records.map((r: { student_id: string; status: string }) => ({
    student_id: r.student_id,
    batch_id,
    date,
    subject: subject || null,
    lecture_slot: lecture_slot || null,
    status: r.status,
  }))

  // Conflict key matches live unique constraint: (student_id, date, lecture_slot)
  const { error } = await service
    .from('attendance')
    .upsert(rows, { onConflict: 'student_id,date,lecture_slot' })

  if (error)
    return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ success: true, count: rows.length })
}
