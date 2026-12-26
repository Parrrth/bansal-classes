// app/api/admin/manage-subjects/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { requirePermission } from '@/lib/requireAdmin'

export async function POST(req: NextRequest) {
  const { admin: adminRow, error: authError, status: authStatus } = await requirePermission('can_manage_exams')
  if (!adminRow) return NextResponse.json({ error: authError }, { status: authStatus })

  const { action, subject, subjectId } = await req.json()
  const service = createServiceClient()

  if (action === 'create') {
    if (!subject?.name?.trim())
      return NextResponse.json({ error: 'Subject name is required' }, { status: 400 })
    const { data, error } = await service
      .from('subjects')
      .insert({ name: subject.name.trim(), code: subject.code?.trim() || null, tenant_id: adminRow.tenant_id })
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
      .eq('tenant_id', adminRow.tenant_id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
  }

  if (action === 'delete') {
    if (!subjectId) return NextResponse.json({ error: 'subjectId required' }, { status: 400 })
    const { error } = await service
      .from('subjects')
      .delete()
      .eq('id', subjectId)
      .eq('tenant_id', adminRow.tenant_id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
}
