// app/api/student/cancel-payment-request/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const service = createServiceClient()

    // Resolve student row
    const { data: studentRow } = await service
      .from('students')
      .select('id')
      .eq('auth_user_id', user.id)
      .maybeSingle()
    if (!studentRow)
      return NextResponse.json({ error: 'Student not found.' }, { status: 404 })

    const body = await req.json()
    const installment_id = String(body?.installment_id || '').trim()
    if (!installment_id)
      return NextResponse.json({ error: 'installment_id is required.' }, { status: 400 })

    // Verify this installment belongs to this student and is in REQUESTED state
    const { data: inst } = await service
      .from('fee_installments')
      .select('id, payment_request_status, student_id')
      .eq('id', installment_id)
      .maybeSingle()

    if (!inst)
      return NextResponse.json({ error: 'Installment not found.' }, { status: 404 })
    if (inst.student_id !== studentRow.id)
      return NextResponse.json({ error: 'Forbidden.' }, { status: 403 })
    if (inst.payment_request_status !== 'REQUESTED')
      return NextResponse.json({ error: 'No pending request to cancel.' }, { status: 400 })

    const { error } = await service
      .from('fee_installments')
      .update({
        payment_request_status: 'NONE',
        payment_request_note: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', installment_id)

    if (error)
      return NextResponse.json({ error: error.message }, { status: 500 })

    return NextResponse.json({ success: true, message: 'Payment request cancelled.' })
  } catch (err) {
    console.error('[cancel-payment-request]', err)
    return NextResponse.json({ error: 'Unexpected server error.' }, { status: 500 })
  }
}
