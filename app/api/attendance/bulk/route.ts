// app/api/attendance/bulk/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/requireAdmin'
import { createClient } from '@supabase/supabase-js'

const service = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(req: NextRequest) {
  const { error: adminError } = await requireAdmin(req)
  if (adminError) return NextResponse.json({ error: adminError }, { status: 403 })

  const { records } = await req.json()
  // records: { student_id, date, lecture_slot, subject, batch_id, status }[]
  if (!Array.isArray(records) || records.length === 0)
    return NextResponse.json({ error: 'records[] required' }, { status: 400 })

  const { error, count } = await service
    .from('attendance')
    .upsert(records, {
      onConflict: 'student_id,date,lecture_slot',
      ignoreDuplicates: false,
    })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true, count: records.length })
}