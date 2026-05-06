// app/api/admin/manage-timetable/route.ts
// POST { action: 'create'|'update'|'delete', slot, slotId? }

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

  const { action, slot, slotId } = await req.json()

  if (action === 'create') {
    if (!slot?.batch_id || !slot?.day_of_week || !slot?.start_time || !slot?.end_time || !slot?.subject)
      return NextResponse.json({ error: 'batch_id, day_of_week, start_time, end_time, subject are required' }, { status: 400 })
    const { data, error } = await service.from('timetables').insert(slot).select('id').single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ id: data.id }, { status: 201 })
  }

  if (action === 'update') {
    if (!slotId) return NextResponse.json({ error: 'slotId required' }, { status: 400 })
    const { error } = await service.from('timetables').update(slot).eq('id', slotId)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
  }

  if (action === 'delete') {
    if (!slotId) return NextResponse.json({ error: 'slotId required' }, { status: 400 })
    const { error } = await service.from('timetables').delete().eq('id', slotId)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
}