// app/api/admin/manage-subjects/route.ts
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
