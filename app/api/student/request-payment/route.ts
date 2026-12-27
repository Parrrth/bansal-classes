// app/api/student/request-payment/route.ts
// Student submits a payment request for an installment.
// Also writes a fee_payment_logs row so the financial audit trail
// captures student-initiated actions, not just admin ones.
import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { studentBlocked } from '@/lib/tenantAccess'

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const service = createServiceClient()

    // Verify this user is a student and grab tenant_id
    const { data: studentRow } = await service
      .from('students')
      .select('id, tenant_id')
      .eq('auth_user_id', user.id)
      .maybeSingle()
    if (!studentRow)
      return NextResponse.json({ error: 'Student record not found.' }, { status: 403 })
    const blocked = await studentBlocked(service, studentRow.tenant_id, 'fees')
    if (blocked) return NextResponse.json({ error: blocked.error }, { status: blocked.status })

    const body = await req.json()
    const installment_id       = String(body?.installment_id || '').trim()
    const payment_request_note = body?.payment_request_note ? String(body.payment_request_note).trim() : null

    if (!installment_id)
      return NextResponse.json({ error: 'installment_id is required.' }, { status: 400 })

    // Verify the installment belongs to this student and is in a requestable state
    const { data: inst } = await service
      .from('fee_installments')
      .select('id, status, payment_request_status, student_id, tenant_id, label, amount')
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

    // ── fee_payment_logs: record that the student submitted a payment request
    const noteStr = [
      `Label: ${inst.label ?? installment_id}`,
      `Amount: ${inst.amount}`,
      payment_request_note ? `Note: ${payment_request_note}` : null,
    ].filter(Boolean).join(' | ')

    service
      .from('fee_payment_logs')
      .insert({
        fee_installment_id:   installment_id,
        tenant_id:            inst.tenant_id ?? studentRow.tenant_id,
        action:               'payment_requested',
        performed_by_admin:   null,
        performed_by_student: studentRow.id,
        note:                 noteStr,
      })
      .then(({ error: logErr }) => {
        if (logErr) console.error('[request-payment] fee_payment_logs insert failed:', logErr.message)
      })

    return NextResponse.json({ success: true, message: 'Payment request sent to admin.' })
  } catch (err) {
    console.error('[request-payment]', err)
    return NextResponse.json({ error: 'Unexpected server error.' }, { status: 500 })
  }
}
