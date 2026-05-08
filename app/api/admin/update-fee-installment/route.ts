// app/api/admin/update-fee-installment/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'

const VALID_STATUSES = ['pending', 'paid', 'overdue', 'waived']
const VALID_REQUEST_STATUSES = ['NONE', 'REQUESTED', 'APPROVED', 'REJECTED']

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

    const update: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    }

    // status (lowercase in DB)
    if (body?.status !== undefined) {
      const rawStatus = String(body.status).toLowerCase()
      update.status = VALID_STATUSES.includes(rawStatus) ? rawStatus : 'pending'
    }

    // payment_request_status (UPPERCASE in DB)
    if (body?.payment_request_status !== undefined) {
      const rawReqStatus = String(body.payment_request_status).toUpperCase()
      if (VALID_REQUEST_STATUSES.includes(rawReqStatus)) {
        update.payment_request_status = rawReqStatus
      }
    }

    // paid_at — set explicitly if passed, else auto-set when status becomes paid
    if (body?.paid_at !== undefined) {
      update.paid_at = body.paid_at || null
    } else if (update.status === 'paid') {
      update.paid_at = new Date().toISOString()
    } else if (update.status && update.status !== 'paid') {
      update.paid_at = null
    }

    // Optional fields
    if (body?.payment_method !== undefined) update.payment_method = body.payment_method || null
    if (body?.approval_note  !== undefined) update.approval_note  = body.approval_note  || null
    if (body?.notes          !== undefined) update.notes          = body.notes          || null
    if (body?.label          !== undefined) update.label          = body.label          || null
    if (body?.due_date       !== undefined) update.due_date       = body.due_date       || null
    if (body?.amount         !== undefined) update.amount         = Number(body.amount)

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
