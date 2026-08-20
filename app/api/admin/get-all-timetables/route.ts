// app/api/admin/get-all-timetables/route.ts
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: adminRow } = await supabase
    .from('admins')
    .select('id, tenant_id')
    .eq('auth_user_id', user.id)
    .maybeSingle()
  if (!adminRow) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { data: batches, error: bErr } = await supabase
    .from('batches')
    .select('id, name')
    .eq('is_active', true)
    .eq('tenant_id', adminRow.tenant_id)
    .order('name')

  if (bErr) return NextResponse.json({ error: bErr.message }, { status: 500 })

  const { data: slots, error: sErr } = await supabase
    .from('timetables')
    .select('*')
    .eq('is_active', true)
    .eq('tenant_id', adminRow.tenant_id)
    .order('day_of_week')
    .order('start_time')

  if (sErr) return NextResponse.json({ error: sErr.message }, { status: 500 })

  return NextResponse.json({ batches: batches ?? [], slots: slots ?? [] })
}
