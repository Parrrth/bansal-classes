// app/api/admin/manage-exam-subjects/route.ts
// Live schema: exam_subjects(id, exam_id, subject_id, max_marks, tenant_id, created_at)
// subject_id is a FK to subjects(id) — NOT a subject_name text field
import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { requirePermission } from '@/lib/requireAdmin'
import { ownsAll } from '@/lib/tenantAccess'

export async function POST(req: NextRequest) {
  const { admin: adminRow, error: authError, status: authStatus } = await requirePermission('can_manage_exams')
  if (!adminRow) return NextResponse.json({ error: authError }, { status: authStatus })

  const { action, subject, subjectId } = await req.json()
  const service = createServiceClient()

  if (action === 'create') {
    if (!subject?.exam_id || !subject?.subject_id || subject?.max_marks == null)
      return NextResponse.json({ error: 'exam_id, subject_id, max_marks required' }, { status: 400 })
    if (!(await ownsAll(service, 'exams', [subject.exam_id], adminRow.tenant_id)) ||
        !(await ownsAll(service, 'subjects', [subject.subject_id], adminRow.tenant_id)))
      return NextResponse.json({ error: 'Exam or subject not found.' }, { status: 404 })
    const { data, error } = await service
      .from('exam_subjects')
      .insert({
        exam_id:    subject.exam_id,
        subject_id: subject.subject_id,
        max_marks:  subject.max_marks,
        tenant_id:  adminRow.tenant_id,
      })
      .select('id')
      .single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ id: data.id }, { status: 201 })
  }

  if (action === 'delete') {
    if (!subjectId) return NextResponse.json({ error: 'subjectId required' }, { status: 400 })

    // Fetch the exam_subjects row first so we have the correct exam_id and subject_id
    // for the marks cascade, AND to verify this row belongs to admin's tenant.
    const { data: esRow } = await service
      .from('exam_subjects')
      .select('id, exam_id, subject_id')
      .eq('id', subjectId)
      .eq('tenant_id', adminRow.tenant_id)
      .maybeSingle()
    if (!esRow) return NextResponse.json({ error: 'Exam subject not found' }, { status: 404 })

    // Delete marks using the correct FK columns: exam_id + subject_id (not exam_subjects.id)
    // Also scope to tenant_id to prevent cross-tenant deletion via service client.
    await service
      .from('marks')
      .delete()
      .eq('exam_id', esRow.exam_id)
      .eq('subject_id', esRow.subject_id)
      .eq('tenant_id', adminRow.tenant_id)

    const { error } = await service
      .from('exam_subjects')
      .delete()
      .eq('id', subjectId)
      .eq('tenant_id', adminRow.tenant_id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    return NextResponse.json({ ok: true })
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
}
