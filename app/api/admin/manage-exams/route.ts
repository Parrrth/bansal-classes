// app/api/admin/manage-exams/route.ts
// Schema: exams(id, name, batch_id, subject_id, date, max_marks)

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

  const { action, exam, examId } = await req.json()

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
    // Delete child rows first
    await service.from('marks').delete().eq('exam_id', examId)
    await service.from('exam_subjects').delete().eq('exam_id', examId)
    await service.from('exam_results').delete().eq('exam_id', examId)
    const { error } = await service.from('exams').delete().eq('id', examId)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
}
