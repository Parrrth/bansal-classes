// app/api/admin/manage-marks/route.ts
// Schema: marks(id, student_id, exam_id, subject_id, marks_obtained)
// Upsert conflict key: (exam_id, subject_id, student_id)
// Absent students: their mark row is DELETED (marks_obtained is NOT NULL in DB)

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

  const { examId, subjectId, marks } = await req.json()
  if (!examId || !subjectId || !Array.isArray(marks))
    return NextResponse.json({ error: 'examId, subjectId, marks[] required' }, { status: 400 })

  const service = createServiceClient()

  // Split into present (upsert) and absent (delete their row so NOT NULL is never violated)
  const presentRecords = marks
    .filter((m: any) => !m.isAbsent && m.marksObtained !== null && m.marksObtained !== undefined && m.marksObtained !== '')
    .map((m: any) => ({
      exam_id:        examId,
      subject_id:     subjectId,
      student_id:     m.studentId,
      marks_obtained: Number(m.marksObtained),
    }))

  const absentStudentIds: string[] = marks
    .filter((m: any) => m.isAbsent)
    .map((m: any) => m.studentId)

  // Upsert present students
  if (presentRecords.length > 0) {
    const { error } = await service
      .from('marks')
      .upsert(presentRecords, { onConflict: 'exam_id,subject_id,student_id', ignoreDuplicates: false })
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // Delete absent students' mark rows (instead of inserting null)
  if (absentStudentIds.length > 0) {
    const { error } = await service
      .from('marks')
      .delete()
      .eq('exam_id', examId)
      .eq('subject_id', subjectId)
      .in('student_id', absentStudentIds)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ ok: true, saved: presentRecords.length, absent: absentStudentIds.length })
}
