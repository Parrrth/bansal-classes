// app/api/admin/manage-marks/route.ts
// Schema: marks(id, student_id, exam_id, subject_id, marks_obtained, tenant_id)
// Upsert conflict key: (exam_id, subject_id, student_id)
// Absent students are stored as is_absent = true with 0 marks (marks_obtained is NOT NULL).
// An empty value clears a mark entered earlier.

import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { requirePermission } from '@/lib/requireAdmin'
import { ownsAll } from '@/lib/tenantAccess'

export async function POST(req: NextRequest) {
  const { admin: adminRow, error: authError, status: authStatus } = await requirePermission('can_manage_exams')
  if (!adminRow) return NextResponse.json({ error: authError }, { status: authStatus })

  const { examId, subjectId, marks } = await req.json()
  if (!examId || !subjectId || !Array.isArray(marks))
    return NextResponse.json({ error: 'examId, subjectId, marks[] required' }, { status: 400 })

  const service = createServiceClient()

  const { data: examSubject } = await service
    .from('exam_subjects')
    .select('max_marks')
    .eq('exam_id', examId)
    .eq('subject_id', subjectId)
    .eq('tenant_id', adminRow.tenant_id)
    .maybeSingle()
  if (!examSubject) return NextResponse.json({ error: 'This subject is not part of the exam.' }, { status: 404 })

  type Entry = { studentId: string; marksObtained?: number | string | null; isAbsent?: boolean }
  const isBlank = (m: Entry) => !m.isAbsent && (m.marksObtained === null || m.marksObtained === undefined || m.marksObtained === '')
  const entries = marks as Entry[]

  const records = entries.filter(m => !isBlank(m)).map(m => ({
    exam_id:        examId,
    subject_id:     subjectId,
    student_id:     m.studentId,
    marks_obtained: m.isAbsent ? 0 : Number(m.marksObtained),
    is_absent:      !!m.isAbsent,
    entered_by:     adminRow.id,
    tenant_id:      adminRow.tenant_id,
  }))
  const max = Number(examSubject.max_marks)
  if (records.some(r => !(r.marks_obtained >= 0 && r.marks_obtained <= max)))
    return NextResponse.json({ error: `Marks must be between 0 and ${max}.` }, { status: 400 })

  if (!(await ownsAll(service, 'students', records.map(r => r.student_id), adminRow.tenant_id)))
    return NextResponse.json({ error: 'A student was not found in your institute.' }, { status: 404 })

  if (records.length > 0) {
    const { error } = await service
      .from('marks')
      .upsert(records, { onConflict: 'exam_id,subject_id,student_id', ignoreDuplicates: false })
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const cleared = entries.filter(isBlank).map(m => m.studentId)
  if (cleared.length > 0) {
    const { error } = await service
      .from('marks')
      .delete()
      .eq('exam_id', examId)
      .eq('subject_id', subjectId)
      .eq('tenant_id', adminRow.tenant_id)
      .in('student_id', cleared)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const absent = records.filter(r => r.is_absent).length
  return NextResponse.json({ ok: true, saved: records.length - absent, absent })
}
