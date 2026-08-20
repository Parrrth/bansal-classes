// app/api/admin/import-marks/route.ts
// Accepts JSON body: { examId, subjects: [{subject_id, subject_name, max_marks}], rows: [{studentId, marks: {subject_id: number|null}, isAbsent: {subject_id: boolean}}] }
// For each subject: upsert present marks, delete absent rows

import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: adminRow } = await supabase
    .from('admins')
    .select('id, tenant_id')
    .eq('auth_user_id', user.id)
    .maybeSingle()
  if (!adminRow) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { examId, subjects, rows } = await req.json()
  if (!examId || !Array.isArray(subjects) || !Array.isArray(rows))
    return NextResponse.json({ error: 'examId, subjects[], rows[] required' }, { status: 400 })

  const service = createServiceClient()
  let totalSaved = 0
  let totalAbsent = 0

  for (const subj of subjects as { subject_id: string; max_marks: number }[]) {
    const presentRecords: {
      exam_id: string
      subject_id: string
      student_id: string
      marks_obtained: number
      tenant_id: string
    }[] = []
    const absentIds: string[] = []

    for (const row of rows as {
      studentId: string
      marks: Record<string, number | null>
      isAbsent: Record<string, boolean>
    }[]) {
      if (row.isAbsent?.[subj.subject_id]) {
        absentIds.push(row.studentId)
      } else if (
        row.marks?.[subj.subject_id] !== null &&
        row.marks?.[subj.subject_id] !== undefined
      ) {
        presentRecords.push({
          exam_id:        examId,
          subject_id:     subj.subject_id,
          student_id:     row.studentId,
          marks_obtained: Number(row.marks[subj.subject_id]),
          tenant_id:      adminRow.tenant_id,
        })
      }
    }

    if (presentRecords.length > 0) {
      const { error } = await service
        .from('marks')
        .upsert(presentRecords, { onConflict: 'exam_id,subject_id,student_id', ignoreDuplicates: false })
      if (error) return NextResponse.json({ error: `${subj.subject_id}: ${error.message}` }, { status: 500 })
      totalSaved += presentRecords.length
    }

    if (absentIds.length > 0) {
      const { error } = await service
        .from('marks')
        .delete()
        .eq('exam_id', examId)
        .eq('subject_id', subj.subject_id)
        .eq('tenant_id', adminRow.tenant_id)
        .in('student_id', absentIds)
      if (error) return NextResponse.json({ error: `delete absent: ${error.message}` }, { status: 500 })
      totalAbsent += absentIds.length
    }
  }

  return NextResponse.json({ ok: true, saved: totalSaved, absent: totalAbsent })
}
