// app/api/admin/add-fee-installment/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { appendAuditLog } from '@/lib/auditLog'

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const service = createServiceClient()

    const { data: adminRow } = await service
      .from('admins')
      .select('id, tenant_id')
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

    const { data: newFee, error } = await service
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
        tenant_id: adminRow.tenant_id,
        payment_request_status: 'NONE',
      })
      .select('id')
      .single()

    if (error)
      return NextResponse.json({ error: error.message }, { status: 500 })

    // ── fee_payment_logs: record installment creation ───────────────────────
    const logNote = [
      `Label: ${label}`,
      `Amount: ${amount}`,
      `Due: ${due_date}`,
      `Status: ${status}`,
      notes ? `Notes: ${notes}` : null,
    ].filter(Boolean).join(' | ')

    service
      .from('fee_payment_logs')
      .insert({
        fee_installment_id:   newFee?.id ?? student_id,
        tenant_id:            adminRow.tenant_id,
        action:               'created',
        performed_by_admin:   adminRow.id,
        performed_by_student: null,
        note:                 logNote,
      })
      .then(({ error: logErr }) => {
        if (logErr) console.error('[add-fee-installment] fee_payment_logs insert failed:', logErr.message)
      })

    // ── audit_logs ──────────────────────────────────────────────────────────
    void appendAuditLog({
      tenant_id:      adminRow.tenant_id,
      actor_admin_id: adminRow.id,
      action_type:    'fee_installment_added',
      target_type:    'fee_installment',
      target_id:      newFee?.id ?? student_id,
      target_label:   label,
      metadata: {
        student_id,
        installment_no,
        amount,
        status,
        due_date,
      },
      ip_address: req.headers.get('x-forwarded-for') ?? req.headers.get('x-real-ip') ?? undefined,
      user_agent: req.headers.get('user-agent') ?? undefined,
    })

    return NextResponse.json({ success: true, message: 'Fee installment added successfully.' })
  } catch (error) {
    console.error('[add-fee-installment]', error)
    return NextResponse.json({ error: 'Unexpected server error while adding fee installment.' }, { status: 500 })
  }
}
