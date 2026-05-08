// app/api/admin/manage-exams/route.ts
// Schema: exams(id, name, batch_id, subject_id, date, max_marks)
// Related: exam_subjects(exam_id, subject_id, max_marks), marks(exam_id, subject_id, student_id)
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

  const { action, exam, examId } = await req.json()
  const service = createServiceClient()

  if (action === 'create') {
    if (!exam?.name || !exam?.batch_id || !exam?.date)
      return NextResponse.json({ error: 'name, batch_id, date required' }, { status: 400 })
    const { data, error } = await service.from('exams').insert(exam).select('id').single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ id: data.id }, { status: 201 })
  }

  if (action === 'update') {
    if (!examId) return NextResponse.json({ error: 'examId required' }, { status: 400 })
    const { error } = await service.from('exams').update(exam).eq('id', examId)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
  }

  if (action === 'delete') {
    if (!examId) return NextResponse.json({ error: 'examId required' }, { status: 400 })
    // marks and exam_subjects both exist and reference exam_id — clean them first
    await service.from('marks').delete().eq('exam_id', examId)
    await service.from('exam_subjects').delete().eq('exam_id', examId)
    const { error } = await service.from('exams').delete().eq('id', examId)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
}
