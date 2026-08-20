// app/api/admin/manage-timetable/route.ts
// POST { action: 'create'|'update'|'delete', slot, slotId? }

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

  const { action, slot, slotId } = await req.json()
  const service = createServiceClient()

  if (action === 'create') {
    // subject is intentionally optional — blank = no class that day
    if (!slot?.batch_id || !slot?.day_of_week || !slot?.start_time || !slot?.end_time)
      return NextResponse.json({ error: 'batch_id, day_of_week, start_time, end_time are required' }, { status: 400 })
    const { data, error } = await service
      .from('timetables')
      .insert({ ...slot, tenant_id: adminRow.tenant_id })
      .select('id')
      .single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ id: data.id }, { status: 201 })
  }

  if (action === 'update') {
    if (!slotId) return NextResponse.json({ error: 'slotId required' }, { status: 400 })
    const { error } = await service
      .from('timetables')
      .update(slot)
      .eq('id', slotId)
      .eq('tenant_id', adminRow.tenant_id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
  }

  if (action === 'delete') {
    if (!slotId) return NextResponse.json({ error: 'slotId required' }, { status: 400 })
    const { error } = await service
      .from('timetables')
      .delete()
      .eq('id', slotId)
      .eq('tenant_id', adminRow.tenant_id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
}
