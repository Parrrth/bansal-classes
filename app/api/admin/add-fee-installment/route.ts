// app/api/admin/add-fee-installment/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'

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

    const student_id     = String(body?.student_id   || '').trim()
    const label          = String(body?.label        || '').trim()
    const due_date       = String(body?.due_date     || '').trim()
    const installment_no = Number(body?.installment_no)
    const amount         = Number(body?.amount)
    const notes          = body?.notes ? String(body.notes).trim() : null

    // status must be lowercase to match live DB values: pending | paid | overdue | waived
    const rawStatus = String(body?.status || '').toLowerCase()
    const status    = rawStatus === 'paid' ? 'paid' : 'pending'

    if (!student_id)
      return NextResponse.json({ error: 'Student is required.' }, { status: 400 })
    if (!label)
      return NextResponse.json({ error: 'Label is required.' }, { status: 400 })
    if (!due_date)
      return NextResponse.json({ error: 'Due date is required.' }, { status: 400 })
    if (Number.isNaN(installment_no) || installment_no <= 0)
      return NextResponse.json({ error: 'Installment number must be a valid positive number.' }, { status: 400 })
    if (Number.isNaN(amount) || amount < 0)
      return NextResponse.json({ error: 'Amount must be a valid number.' }, { status: 400 })

    const paid_at = status === 'paid' ? new Date().toISOString() : null

    const service = createServiceClient()
    const { error } = await service
      .from('fee_installments')
      .insert({
        student_id,
        installment_no,
        label,
        due_date,
        amount,
        status,
        paid_at,
        notes,
        // required by DB check constraint: must be one of NONE | REQUESTED | APPROVED | REJECTED
        payment_request_status: 'NONE',
      })

    if (error)
      return NextResponse.json({ error: error.message }, { status: 500 })

    return NextResponse.json({ success: true, message: 'Fee installment added successfully.' })
  } catch (error) {
    console.error('[add-fee-installment]', error)
    return NextResponse.json({ error: 'Unexpected server error while adding fee installment.' }, { status: 500 })
  }
}
