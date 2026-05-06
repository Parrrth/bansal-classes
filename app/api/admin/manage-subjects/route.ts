// app/api/admin/manage-subjects/route.ts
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
    if (!subject?.name?.trim())
      return NextResponse.json({ error: 'Subject name is required' }, { status: 400 })
    const { data, error } = await service
      .from('subjects')
      .insert({ name: subject.name.trim(), code: subject.code?.trim() || null })
      .select('id').single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ id: data.id }, { status: 201 })
  }

  if (action === 'update') {
    if (!subjectId) return NextResponse.json({ error: 'subjectId required' }, { status: 400 })
    const { error } = await service
      .from('subjects')
      .update({ name: subject.name.trim(), code: subject.code?.trim() || null })
      .eq('id', subjectId)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
  }

  if (action === 'delete') {
    if (!subjectId) return NextResponse.json({ error: 'subjectId required' }, { status: 400 })
    const { error } = await service.from('subjects').delete().eq('id', subjectId)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
}