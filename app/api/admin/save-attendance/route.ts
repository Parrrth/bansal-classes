import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  // Verify admin
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: caller } = await supabase
    .from('users').select('role').eq('auth_user_id', user.id).single()
  if (caller?.role !== 'admin')
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { batch_id, date, subject, records } = await req.json()

  if (!batch_id || !date || !Array.isArray(records) || records.length === 0)
    return NextResponse.json({ error: 'batch_id, date and records are required' }, { status: 400 })

  const service = createServiceClient()

  // Upsert — if already saved for this batch+date+student, update it
  const rows = records.map((r: { student_id: string; status: string }) => ({
    student_id: r.student_id,
    batch_id,
    date,
    subject: subject || null,
    status: r.status,
  }))

  const { error } = await service
    .from('attendance')
    .upsert(rows, { onConflict: 'student_id,date,batch_id' })

  if (error)
    return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ success: true, count: rows.length })
}