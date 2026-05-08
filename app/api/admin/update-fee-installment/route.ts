// app/api/admin/update-fee-installment/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'

const VALID_STATUSES = ['pending', 'paid', 'overdue', 'waived']

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { data: adminRow } = await supabase
      .from('admins')
      .select('id')
      .eq('auth_user_id', user.id)
      .maybeSingle()
    if (!adminRow)
      return NextResponse.json({ error: 'Forbidden. Admin access required.' }, { status: 403 })

    const body = await req.json()
    const id = String(body?.id || '').trim()

    if (!id)
      return NextResponse.json({ error: 'Installment id is required.' }, { status: 400 })

    // status must be lowercase and one of the 4 valid live DB values
    const rawStatus = String(body?.status || '').toLowerCase()
    const status    = VALID_STATUSES.includes(rawStatus) ? rawStatus : 'pending'

    const paid_at = status === 'paid' ? new Date().toISOString() : null

    const update: Record<string, unknown> = {
      status,
      paid_at,
      updated_at: new Date().toISOString(),
    }

    // Optional fields callers may also want to update in the same request
    if (body?.notes          !== undefined) update.notes          = body.notes          || null
    if (body?.label          !== undefined) update.label          = body.label          || null
    if (body?.due_date       !== undefined) update.due_date       = body.due_date       || null
    if (body?.amount         !== undefined) update.amount         = Number(body.amount)
    if (body?.payment_method !== undefined) update.payment_method = body.payment_method || null

    const service = createServiceClient()
    const { error } = await service
      .from('fee_installments')
      .update(update)
      .eq('id', id)

    if (error)
      return NextResponse.json({ error: error.message }, { status: 500 })

    return NextResponse.json({ success: true, message: 'Fee installment updated successfully.' })
  } catch (error) {
    console.error('[update-fee-installment]', error)
    return NextResponse.json({ error: 'Unexpected server error while updating fee installment.' }, { status: 500 })
  }
}
