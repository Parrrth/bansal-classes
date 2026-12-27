// app/api/student/cancel-payment-request/route.ts
import { NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { studentBlocked } from '@/lib/tenantAccess'

export async function POST(req: Request) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const { installment_id } = body
  if (!installment_id) return NextResponse.json({ error: 'installment_id required' }, { status: 400 })

  // Resolve student row
  const { data: student, error: sErr } = await supabase
    .from('students')
    .select('id, tenant_id')
    .eq('auth_user_id', user.id)
    .single()

  if (sErr || !student) return NextResponse.json({ error: 'Student not found' }, { status: 404 })
  const blocked = await studentBlocked(createServiceClient(), student.tenant_id, 'fees')
  if (blocked) return NextResponse.json({ error: blocked.error }, { status: blocked.status })

  // Verify the installment belongs to this student AND is in REQUESTED state
  const { data: inst, error: iErr } = await supabase
    .from('fee_installments')
    .select('id, payment_request_status, student_id')
    .eq('id', installment_id)
    .single()

  if (iErr || !inst) return NextResponse.json({ error: 'Installment not found' }, { status: 404 })
  if (inst.student_id !== student.id) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  if (inst.payment_request_status !== 'REQUESTED') {
    return NextResponse.json({ error: 'No active request to cancel' }, { status: 400 })
  }

  // Ownership and state verified above; service role matches request-payment.
  const { error: upErr } = await createServiceClient()
    .from('fee_installments')
    .update({
      payment_request_status: 'NONE',
      payment_request_note: null,
      payment_requested_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', installment_id)

  if (upErr) {
    console.error('[cancel-payment-request]', upErr)
    return NextResponse.json({ error: upErr.message }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}
