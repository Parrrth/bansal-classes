// app/api/admin/manage-batch-students/route.ts
// POST  { action: 'add' | 'remove', studentId, batchId }

import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { requirePermission } from '@/lib/requireAdmin'
import { ownsAll } from '@/lib/tenantAccess'

export async function POST(req: NextRequest) {
  const { admin: adminRow, error: authError, status: authStatus } = await requirePermission('can_manage_students')
  if (!adminRow) return NextResponse.json({ error: authError }, { status: authStatus })

  const { action, studentId, batchId } = await req.json()
  if (!studentId) return NextResponse.json({ error: 'studentId required' }, { status: 400 })

  const service = createServiceClient()

  if (action === 'add') {
    if (!batchId) return NextResponse.json({ error: 'batchId required' }, { status: 400 })
    if (!(await ownsAll(service, 'batches', [batchId], adminRow.tenant_id)))
      return NextResponse.json({ error: 'Batch not found.' }, { status: 404 })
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
