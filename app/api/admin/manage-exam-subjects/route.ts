// app/api/admin/manage-exam-subjects/route.ts
// Schema: exam_subjects(id, exam_id, subject_id, max_marks)
// subject_id references public.subjects(id)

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

  const { action, subject, subjectId } = await req.json()

  if (action === 'create') {
    if (!subject?.exam_id || !subject?.subject_id || subject?.max_marks == null)
      return NextResponse.json({ error: 'exam_id, subject_id, max_marks required' }, { status: 400 })
    const { data, error } = await service
      .from('exam_subjects')
      .insert({ exam_id: subject.exam_id, subject_id: subject.subject_id, max_marks: subject.max_marks })
      .select('id')
      .single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ id: data.id }, { status: 201 })
  }

  if (action === 'delete') {
    if (!subjectId) return NextResponse.json({ error: 'subjectId required' }, { status: 400 })
    // Get subject_id from exam_subjects row first (for marks cleanup)
    const { data: row } = await service.from('exam_subjects').select('subject_id, exam_id').eq('id', subjectId).single()
    if (row) {
      await service.from('marks').delete().eq('exam_id', row.exam_id).eq('subject_id', row.subject_id)
    }
    const { error } = await service.from('exam_subjects').delete().eq('id', subjectId)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
}
