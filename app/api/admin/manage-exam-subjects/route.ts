// app/api/admin/manage-exam-subjects/route.ts
// POST { action: 'create'|'delete', subject?, subjectId? }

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

  const { action, subject, subjectId } = await req.json()
  const service = createServiceClient()

  if (action === 'create') {
    if (!subject?.exam_id || !subject?.subject_name || subject?.max_marks == null)
      return NextResponse.json({ error: 'exam_id, subject_name, max_marks required' }, { status: 400 })
    const { data, error } = await service.from('exam_subjects').insert(subject).select('id').single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ id: data.id }, { status: 201 })
  }

  if (action === 'delete') {
    if (!subjectId) return NextResponse.json({ error: 'subjectId required' }, { status: 400 })
    await service.from('marks').delete().eq('exam_subject_id', subjectId)
    const { error } = await service.from('exam_subjects').delete().eq('id', subjectId)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
}
