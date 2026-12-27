// GET /api/student/fees — the signed-in student's installments, with concessions applied.
import { NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { loadStudentFees } from '@/lib/studentFees'
import { studentBlocked } from '@/lib/tenantAccess'

export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const service = createServiceClient()
    const { data: student } = await service
      .from('students').select('id, tenant_id').eq('auth_user_id', user.id).maybeSingle()
    if (!student) return NextResponse.json({ error: 'Student record not found.' }, { status: 403 })
    const blocked = await studentBlocked(service, student.tenant_id, 'fees')
    if (blocked) return NextResponse.json({ error: blocked.error }, { status: blocked.status })

    const fees = await loadStudentFees(service, student.tenant_id, [student.id])
    return NextResponse.json({
      installments: fees.map(f => ({
        id: f.id, installment_no: f.installment_no, label: f.label, due_date: f.due_date,
        amount: Number(f.amount), discount: f.discount, net: f.net,
        status: f.status, paid_at: f.paid_at, payment_method: f.payment_method, approval_note: f.approval_note,
        payment_request_status: f.payment_request_status, payment_request_note: f.payment_request_note,
        rejection_reason: f.rejection_reason, notes: f.notes,
      })),
    })
  } catch (err) {
    console.error('[student/fees]', err)
    return NextResponse.json({ error: 'Could not load fee details.' }, { status: 500 })
  }
}
