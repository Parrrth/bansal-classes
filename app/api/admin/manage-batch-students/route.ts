// app/api/admin/manage-batch-students/route.ts
// POST  { action: 'add' | 'remove', studentId, batchId }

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

  const { action, studentId, batchId } = await req.json()
  if (!studentId) return NextResponse.json({ error: 'studentId required' }, { status: 400 })

  if (action === 'add') {
    if (!batchId) return NextResponse.json({ error: 'batchId required' }, { status: 400 })
    const { error } = await service
      .from('students')
      .update({ batch_id: batchId })
      .eq('id', studentId)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
  }

  if (action === 'remove') {
    const { error } = await service
      .from('students')
      .update({ batch_id: null })
      .eq('id', studentId)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
}