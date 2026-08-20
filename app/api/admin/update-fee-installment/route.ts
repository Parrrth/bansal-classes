// app/api/admin/update-fee-installment/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { appendAuditLog } from '@/lib/auditLog'

const VALID_STATUSES = ['pending', 'paid', 'overdue', 'waived']
const VALID_REQUEST_STATUSES = ['NONE', 'REQUESTED', 'APPROVED', 'REJECTED']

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
    const id = String(body?.id || '').trim()

    if (!id)
      return NextResponse.json({ error: 'Installment id is required.' }, { status: 400 })

    // Fetch current installment to compare status for log — scoped to admin's tenant
    const { data: existing } = await service
      .from('fee_installments')
      .select('status, payment_request_status, amount, student_id, label, tenant_id')
      .eq('id', id)
      .eq('tenant_id', adminRow.tenant_id)
      .maybeSingle()

    if (!existing)
      return NextResponse.json({ error: 'Installment not found' }, { status: 404 })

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
        // Persist rejection reason when admin rejects
        if (rawReqStatus === 'REJECTED') {
          update.rejection_reason = body?.approval_note || body?.rejection_reason || null
        }
        // Clear rejection reason when re-approved or reset
        if (rawReqStatus === 'APPROVED' || rawReqStatus === 'NONE') {
          update.rejection_reason = null
        }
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

    const { error } = await service
      .from('fee_installments')
      .update(update)
      .eq('id', id)
      .eq('tenant_id', adminRow.tenant_id)

    if (error)
      return NextResponse.json({ error: error.message }, { status: 500 })

    // ── fee_payment_logs (financial audit trail) ───────────────────────────
    const note = [
      body?.approval_note ? `Note: ${body.approval_note}` : null,
      body?.payment_method ? `Method: ${body.payment_method}` : null,
      existing?.status && update.status && existing.status !== update.status
        ? `Status: ${existing.status} → ${update.status}` : null,
      existing?.payment_request_status && update.payment_request_status &&
      existing.payment_request_status !== update.payment_request_status
        ? `Request: ${existing.payment_request_status} → ${update.payment_request_status}` : null,
    ].filter(Boolean).join(' | ') || null

    let feeAction = 'updated'
    if (update.status) {
      if (update.status === 'paid')    feeAction = 'marked_paid'
      else if (update.status === 'waived')  feeAction = 'waived'
      else if (update.status === 'overdue') feeAction = 'marked_overdue'
      else feeAction = `status_changed_to_${update.status}`
    } else if (update.payment_request_status) {
      if (update.payment_request_status === 'APPROVED') feeAction = 'payment_request_approved'
      else if (update.payment_request_status === 'REJECTED') feeAction = 'payment_request_rejected'
      else feeAction = `request_status_${String(update.payment_request_status).toLowerCase()}`
    }

    service
      .from('fee_payment_logs')
      .insert({
        fee_installment_id:    id,
        tenant_id:             adminRow.tenant_id ?? existing?.tenant_id,
        action:                feeAction,
        performed_by_admin:    adminRow.id,
        performed_by_student:  null,
        note,
      })
      .then(({ error: logErr }) => {
        if (logErr) console.error('[update-fee-installment] fee_payment_logs insert failed:', logErr.message)
      })

    // ── audit_logs (admin action trail) ───────────────────────────────────
    void appendAuditLog({
      tenant_id:      adminRow.tenant_id,
      actor_admin_id: adminRow.id,
      action_type:    'fee_payment_request_actioned',
      target_type:    'fee_installment',
      target_id:      id,
      target_label:   existing?.label ?? id,
      metadata: {
        action:             feeAction,
        old_status:         existing?.status ?? null,
        new_status:         (update.status as string | undefined) ?? null,
        old_request_status: existing?.payment_request_status ?? null,
        new_request_status: (update.payment_request_status as string | undefined) ?? null,
        student_id:         existing?.student_id ?? null,
        amount:             existing?.amount ?? null,
        payment_method:     body?.payment_method ?? null,
      },
      ip_address: req.headers.get('x-forwarded-for') ?? req.headers.get('x-real-ip') ?? undefined,
      user_agent: req.headers.get('user-agent') ?? undefined,
    })

    return NextResponse.json({ success: true, message: 'Fee installment updated successfully.' })
  } catch (error) {
    console.error('[update-fee-installment]', error)
    return NextResponse.json({ error: 'Unexpected server error while updating fee installment.' }, { status: 500 })
  }
}
