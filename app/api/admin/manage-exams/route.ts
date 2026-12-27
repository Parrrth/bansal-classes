// app/api/admin/manage-exams/route.ts
// Schema: exams(id, name, batch_id, subject_id, date, max_marks, tenant_id)
// Related: exam_subjects(exam_id, subject_id, max_marks, tenant_id), marks(exam_id, subject_id, student_id, tenant_id)
import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { appendAuditLog } from '@/lib/auditLog'
import { requirePermission } from '@/lib/requireAdmin'
import { ownsAll } from '@/lib/tenantAccess'

export async function POST(req: NextRequest) {
  const { admin: adminRow, error: authError, status: authStatus } = await requirePermission('can_manage_exams')
  if (!adminRow) return NextResponse.json({ error: authError }, { status: authStatus })

  const { action, exam, examId } = await req.json()
  const service = createServiceClient()

  if (exam?.batch_id && !(await ownsAll(service, 'batches', [exam.batch_id], adminRow.tenant_id)))
    return NextResponse.json({ error: 'Batch not found.' }, { status: 404 })

  if (action === 'create') {
    if (!exam?.name || !exam?.batch_id || !exam?.date)
      return NextResponse.json({ error: 'name, batch_id, date required' }, { status: 400 })

    // Strip any client-supplied tenant_id; always use server-verified adminRow.tenant_id
    const { tenant_id: _ignored, subjects: rawSubjects, ...examFields } = exam
    const subjects = (Array.isArray(rawSubjects) ? rawSubjects : [])
      .map((s: { subject_id?: string; max_marks?: number }) => ({ subject_id: String(s?.subject_id ?? ''), max_marks: Number(s?.max_marks) }))
    if (subjects.some(s => !s.subject_id || !(s.max_marks > 0)))
      return NextResponse.json({ error: 'Every subject needs max marks above 0.' }, { status: 400 })
    const subjectIds = subjects.map(s => s.subject_id)
    if (new Set(subjectIds).size !== subjectIds.length)
      return NextResponse.json({ error: 'The same subject was added twice.' }, { status: 400 })
    if (subjectIds.length > 0) {
      const { data: known } = await service.from('subjects').select('id').in('id', subjectIds).eq('tenant_id', adminRow.tenant_id)
      if ((known ?? []).length !== subjectIds.length)
        return NextResponse.json({ error: 'One of the subjects was not found.' }, { status: 400 })
    }

    const { data, error } = await service
      .from('exams')
      .insert({ ...examFields, tenant_id: adminRow.tenant_id })
      .select('id')
      .single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    if (subjects.length > 0) {
      const { error: subjectError } = await service
        .from('exam_subjects')
        .insert(subjects.map(s => ({ ...s, exam_id: data.id, tenant_id: adminRow.tenant_id })))
      if (subjectError) {
        // Do not leave a half-created exam behind
        await service.from('exams').delete().eq('id', data.id).eq('tenant_id', adminRow.tenant_id)
        return NextResponse.json({ error: subjectError.message }, { status: 500 })
      }
    }

    void appendAuditLog({
      tenant_id:      adminRow.tenant_id,
      actor_admin_id: adminRow.id,
      action_type:    'exam_created',
      target_type:    'exam',
      target_id:      data.id,
      target_label:   exam.name,
      metadata: { batch_id: exam.batch_id, date: exam.date },
      ip_address: req.headers.get('x-forwarded-for') ?? req.headers.get('x-real-ip') ?? undefined,
      user_agent: req.headers.get('user-agent') ?? undefined,
    })

    return NextResponse.json({ id: data.id }, { status: 201 })
  }

  if (action === 'update') {
    if (!examId) return NextResponse.json({ error: 'examId required' }, { status: 400 })

    // Scope update to admin's tenant — prevents cross-tenant modification
    const { tenant_id: _ignored, subjects: _subjects, ...examFields } = exam ?? {}
    const { error } = await service
      .from('exams')
      .update({ ...examFields, tenant_id: adminRow.tenant_id })
      .eq('id', examId)
      .eq('tenant_id', adminRow.tenant_id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    void appendAuditLog({
      tenant_id:      adminRow.tenant_id,
      actor_admin_id: adminRow.id,
      action_type:    'exam_updated',
      target_type:    'exam',
      target_id:      examId,
      target_label:   exam?.name ?? examId,
      metadata: { changes: examFields },
      ip_address: req.headers.get('x-forwarded-for') ?? req.headers.get('x-real-ip') ?? undefined,
      user_agent: req.headers.get('user-agent') ?? undefined,
    })

    return NextResponse.json({ ok: true })
  }

  if (action === 'delete') {
    if (!examId) return NextResponse.json({ error: 'examId required' }, { status: 400 })

    // Fetch exam name scoped to tenant before deletion for audit label
    const { data: examRow } = await service
      .from('exams')
      .select('name')
      .eq('id', examId)
      .eq('tenant_id', adminRow.tenant_id)
      .maybeSingle()

    // examRow being null means either the exam doesn't exist or belongs to another tenant — abort
    if (!examRow) return NextResponse.json({ error: 'Exam not found' }, { status: 404 })

    // Cascade deletes scoped to tenant_id to prevent cross-tenant data loss
    await service.from('marks').delete().eq('exam_id', examId).eq('tenant_id', adminRow.tenant_id)
    await service.from('exam_subjects').delete().eq('exam_id', examId).eq('tenant_id', adminRow.tenant_id)
    const { error } = await service
      .from('exams')
      .delete()
      .eq('id', examId)
      .eq('tenant_id', adminRow.tenant_id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    void appendAuditLog({
      tenant_id:      adminRow.tenant_id,
      actor_admin_id: adminRow.id,
      action_type:    'exam_deleted',
      target_type:    'exam',
      target_id:      examId,
      target_label:   examRow.name,
      ip_address: req.headers.get('x-forwarded-for') ?? req.headers.get('x-real-ip') ?? undefined,
      user_agent: req.headers.get('user-agent') ?? undefined,
    })

    return NextResponse.json({ ok: true })
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
}
