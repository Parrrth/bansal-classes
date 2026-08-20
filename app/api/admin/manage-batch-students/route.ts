// app/api/admin/manage-batch-students/route.ts
// POST  { action: 'add' | 'remove', studentId, batchId }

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

  const { action, studentId, batchId } = await req.json()
  if (!studentId) return NextResponse.json({ error: 'studentId required' }, { status: 400 })

  const service = createServiceClient()

  if (action === 'add') {
    if (!batchId) return NextResponse.json({ error: 'batchId required' }, { status: 400 })
    const { error } = await service
      .from('students')
      .update({ batch_id: batchId })
      .eq('id', studentId)
      .eq('tenant_id', adminRow.tenant_id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
  }

  if (action === 'remove') {
    const { error } = await service
      .from('students')
      .update({ batch_id: null })
      .eq('id', studentId)
      .eq('tenant_id', adminRow.tenant_id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
}
