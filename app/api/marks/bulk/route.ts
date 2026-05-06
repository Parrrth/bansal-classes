import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const service = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(req: NextRequest) {
  const { records } = await req.json()
  // records: { exam_id, student_id, subject_id, marks_obtained }[]

  if (!Array.isArray(records) || records.length === 0)
    return NextResponse.json({ error: 'records[] required' }, { status: 400 })

  const { error } = await service
    .from('marks')
    .upsert(records, { onConflict: 'exam_id,student_id,subject_id' })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true, count: records.length })
}