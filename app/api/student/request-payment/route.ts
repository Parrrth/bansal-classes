// app/api/student/request-payment/route.ts
// Student submits a payment request for an installment.
// Replaces the direct supabase.update() call in the student fees page.
import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    // Verify this user is a student
    const { data: studentRow } = await supabase
      .from('students')
      .select('id')
      .eq('auth_user_id', user.id)
      .maybeSingle()
    if (!studentRow)
      return NextResponse.json({ error: 'Student record not found.' }, { status: 403 })

    const body = await req.json()
    const installment_id   = String(body?.installment_id || '').trim()
    const payment_request_note = body?.payment_request_note ? String(body.payment_request_note).trim() : null

    if (!installment_id)
      return NextResponse.json({ error: 'installment_id is required.' }, { status: 400 })

    const service = createServiceClient()

    // Verify the installment belongs to this student and is in a requestable state
    const { data: inst } = await service
      .from('fee_installments')
      .select('id, status, payment_request_status, student_id')
      .eq('id', installment_id)
      .maybeSingle()

    if (!inst)
      return NextResponse.json({ error: 'Installment not found.' }, { status: 404 })
    if (inst.student_id !== studentRow.id)
      return NextResponse.json({ error: 'You can only request payment for your own installments.' }, { status: 403 })
    if (inst.status === 'paid' || inst.status === 'waived')
      return NextResponse.json({ error: 'This installment is already paid or waived.' }, { status: 400 })
    if (inst.payment_request_status === 'REQUESTED')
      return NextResponse.json({ error: 'A payment request is already pending for this installment.' }, { status: 400 })

    const { error } = await service
      .from('fee_installments')
      .update({
        payment_request_status: 'REQUESTED',
        payment_requested_at:   new Date().toISOString(),
        payment_request_note,
      })
      .eq('id', installment_id)

    if (error)
      return NextResponse.json({ error: error.message }, { status: 500 })

    return NextResponse.json({ success: true, message: 'Payment request sent to admin.' })
  } catch (err) {
    console.error('[request-payment]', err)
    return NextResponse.json({ error: 'Unexpected server error.' }, { status: 500 })
  }
}
