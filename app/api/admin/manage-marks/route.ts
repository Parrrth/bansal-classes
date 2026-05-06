// app/api/admin/manage-marks/route.ts
// Schema: marks(id, student_id, exam_id, subject_id, marks_obtained)
// Upsert conflict key: (exam_id, subject_id, student_id)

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

  const { examId, subjectId, marks } = await req.json()
  if (!examId || !subjectId || !Array.isArray(marks))
    return NextResponse.json({ error: 'examId, subjectId, marks[] required' }, { status: 400 })

  const records = marks.map((m: { studentId: string; marksObtained: number | null; isAbsent?: boolean }) => ({
    exam_id: examId,
    subject_id: subjectId,
    student_id: m.studentId,
    marks_obtained: m.isAbsent ? null : (m.marksObtained ?? null),
  }))

  const { error } = await service
    .from('marks')
    .upsert(records, { onConflict: 'exam_id,subject_id,student_id', ignoreDuplicates: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true, count: records.length })
}
