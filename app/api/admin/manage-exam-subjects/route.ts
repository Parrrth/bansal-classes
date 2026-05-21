// app/api/admin/manage-exam-subjects/route.ts
// Live schema: exam_subjects(id, exam_id, subject_id, max_marks, created_at)
// subject_id is a FK to subjects(id) — NOT a subject_name text field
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
  if (!adminRow)
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { action, subject, subjectId } = await req.json()
  const service = createServiceClient()

  if (action === 'create') {
    if (!subject?.exam_id || !subject?.subject_id || subject?.max_marks == null)
      return NextResponse.json({ error: 'exam_id, subject_id, max_marks required' }, { status: 400 })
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
    // Delete marks that reference this exam_subject before deleting the exam_subject row
    await service.from('marks').delete().eq('subject_id', subjectId)
    const { error } = await service.from('exam_subjects').delete().eq('id', subjectId)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
}
