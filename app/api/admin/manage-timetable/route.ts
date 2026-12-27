// app/api/admin/manage-timetable/route.ts
// POST { action: 'create'|'update'|'delete', slot, slotId? }

import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { requirePermission } from '@/lib/requireAdmin'
import { ownsAll } from '@/lib/tenantAccess'

const SLOT_FIELDS = ['batch_id', 'day_of_week', 'start_time', 'end_time', 'subject', 'faculty_name', 'room', 'notes', 'is_active']

export async function POST(req: NextRequest) {
  const { admin: adminRow, error: authError, status: authStatus } = await requirePermission('can_manage_timetable')
  if (!adminRow) return NextResponse.json({ error: authError }, { status: authStatus })

  const { action, slot: rawSlot, slotId } = await req.json()
  const service = createServiceClient()

  // Only known fields, so a request can never move a period to another institute
  const slot = Object.fromEntries(Object.entries(rawSlot ?? {}).filter(([k]) => SLOT_FIELDS.includes(k)))
  if (slot.batch_id && !(await ownsAll(service, 'batches', [String(slot.batch_id)], adminRow.tenant_id)))
    return NextResponse.json({ error: 'Batch not found.' }, { status: 404 })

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
