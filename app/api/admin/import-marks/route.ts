// app/api/admin/import-marks/route.ts
// Accepts JSON body: { examId, subjects: [{subject_id, subject_name, max_marks}], rows: [{studentId, marks: {subject_id: number|null}, isAbsent: {subject_id: boolean}}] }
// For each subject: upsert marks; absent students are stored as is_absent = true with 0 marks

import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { requirePermission } from '@/lib/requireAdmin'
import { ownsAll } from '@/lib/tenantAccess'

export async function POST(req: NextRequest) {
  const { admin: adminRow, error: authError, status: authStatus } = await requirePermission('can_manage_exams')
  if (!adminRow) return NextResponse.json({ error: authError }, { status: authStatus })

  const { examId, subjects, rows } = await req.json()
  if (!examId || !Array.isArray(subjects) || !Array.isArray(rows))
    return NextResponse.json({ error: 'examId, subjects[], rows[] required' }, { status: 400 })

  const service = createServiceClient()
  if (!(await ownsAll(service, 'exams', [examId], adminRow.tenant_id)) ||
      !(await ownsAll(service, 'subjects', subjects.map((s: { subject_id: string }) => s.subject_id), adminRow.tenant_id)) ||
      !(await ownsAll(service, 'students', rows.map((r: { studentId: string }) => r.studentId), adminRow.tenant_id)))
    return NextResponse.json({ error: 'The exam, a subject or a student was not found in your institute.' }, { status: 404 })
  let totalSaved = 0
  let totalAbsent = 0

  for (const subj of subjects as { subject_id: string; max_marks: number }[]) {
    const records: {
      exam_id: string
      subject_id: string
      student_id: string
      marks_obtained: number
      is_absent: boolean
      tenant_id: string | null
    }[] = []
    let absent = 0

    for (const row of rows as {
      studentId: string
      marks: Record<string, number | null>
      isAbsent: Record<string, boolean>
    }[]) {
      if (row.isAbsent?.[subj.subject_id]) {
        absent++
        records.push({
          exam_id:        examId,
          subject_id:     subj.subject_id,
          student_id:     row.studentId,
          marks_obtained: 0,
          is_absent:      true,
          tenant_id:      adminRow.tenant_id,
        })
      } else if (
        row.marks?.[subj.subject_id] !== null &&
        row.marks?.[subj.subject_id] !== undefined
      ) {
        records.push({
          exam_id:        examId,
          subject_id:     subj.subject_id,
          student_id:     row.studentId,
          marks_obtained: Number(row.marks[subj.subject_id]),
          is_absent:      false,
          tenant_id:      adminRow.tenant_id,
        })
      }
    }

    if (records.length > 0) {
      const { error } = await service
        .from('marks')
        .upsert(records, { onConflict: 'exam_id,subject_id,student_id', ignoreDuplicates: false })
      if (error) return NextResponse.json({ error: `${subj.subject_id}: ${error.message}` }, { status: 500 })
      totalSaved += records.length - absent
      totalAbsent += absent
    }
  }

  return NextResponse.json({ ok: true, saved: totalSaved, absent: totalAbsent })
}
