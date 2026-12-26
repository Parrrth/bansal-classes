// app/api/admin/update-fee-installment/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { appendAuditLog } from '@/lib/auditLog'
import { requirePermission } from '@/lib/requireAdmin'
import { concessionColumns, isMissingColumn, loadStudentFees, MIGRATION_HINT } from '@/lib/studentFees'

const VALID_STATUSES = ['pending', 'paid', 'overdue', 'waived']
const VALID_REQUEST_STATUSES = ['NONE', 'REQUESTED', 'APPROVED', 'REJECTED']

export async function POST(req: NextRequest) {
  try {
    const { admin: adminRow, error: authError, status: authStatus } = await requirePermission('can_manage_fees')
    if (!adminRow) return NextResponse.json({ error: authError }, { status: authStatus })
    const service = createServiceClient()

    const body = await req.json()
    const id = String(body?.id || '').trim()

    if (!id) return NextResponse.json({ error: 'Installment id is required.' }, { status: 400 })

    const { data: existing } = await service
      .from('fee_installments')
      .select('status, payment_request_status, amount, student_id, label, tenant_id')
      .eq('id', id)
      .eq('tenant_id', adminRow.tenant_id)
      .maybeSingle()

    if (!existing) return NextResponse.json({ error: 'Installment not found' }, { status: 404 })

    const update: Record<string, unknown> = { updated_at: new Date().toISOString() }

    if (body?.status !== undefined) {
      const rawStatus = String(body.status).toLowerCase()
      update.status = VALID_STATUSES.includes(rawStatus) ? rawStatus : 'pending'
    }

    if (body?.payment_request_status !== undefined) {
      const rawReqStatus = String(body.payment_request_status).toUpperCase()
      if (VALID_REQUEST_STATUSES.includes(rawReqStatus)) {
        update.payment_request_status = rawReqStatus
        if (rawReqStatus === 'REJECTED') {
          update.rejection_reason = body?.approval_note || body?.rejection_reason || null
        }
        if (rawReqStatus === 'APPROVED' || rawReqStatus === 'NONE') {
          update.rejection_reason = null
        }
      }
    }

    if (body?.paid_at !== undefined) {
      update.paid_at = body.paid_at || null
    } else if (update.status === 'paid') {
      update.paid_at = new Date().toISOString()
    } else if (update.status && update.status !== 'paid') {
      update.paid_at = null
    }

    if (body?.payment_method !== undefined) update.payment_method = body.payment_method || null
    if (body?.approval_note  !== undefined) update.approval_note  = body.approval_note  || null
    if (body?.notes          !== undefined) update.notes          = body.notes          || null
    if (body?.label          !== undefined) update.label          = body.label          || null
    if (body?.amount         !== undefined) update.amount         = Number(body.amount)

    // Reverting a settled installment starts it afresh. Leaving the old request as
    // APPROVED would stop the student from ever sending a new one.
    const wasSettled = existing.status === 'paid' || existing.status === 'waived'
    if (wasSettled && (update.status === 'pending' || update.status === 'overdue')) {
      update.payment_request_status = 'NONE'
      update.payment_request_note   = null
      update.payment_requested_at   = null
      update.payment_method         = null
      update.rejection_reason       = null
    }

    // A paid installment records the concession it was paid with; reverting releases it
    if (update.status && update.status !== existing.status && existing.student_id) {
      const fees = await loadStudentFees(service, existing.tenant_id, [existing.student_id])
      const fee  = fees.find(f => f.id === id)
      if (fee) Object.assign(update, concessionColumns(fee, update.status as string))
    }

    // 1. Await the primary update
    const { error } = await service
      .from('fee_installments')
      .update(update)
      .eq('id', id)
      .eq('tenant_id', adminRow.tenant_id)

    if (error) return NextResponse.json({ error: isMissingColumn(error) ? MIGRATION_HINT : error.message }, { status: 500 })

    // 2. Format Financial Log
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
      if (update.status === 'paid') feeAction = 'marked_paid'
      else if (update.status === 'waived') feeAction = 'waived'
      else if (update.status === 'overdue') feeAction = 'marked_overdue'
      else feeAction = `status_changed_to_${update.status}`
    } else if (update.payment_request_status) {
      if (update.payment_request_status === 'APPROVED') feeAction = 'payment_request_approved'
      else if (update.payment_request_status === 'REJECTED') feeAction = 'payment_request_rejected'
      else feeAction = `request_status_${String(update.payment_request_status).toLowerCase()}`
    }

    // 3. STRICTLY AWAIT Financial Audit Trail (No silent failures)
    const { error: logErr } = await service
      .from('fee_payment_logs')
      .insert({
        fee_installment_id:    id,
        tenant_id:             adminRow.tenant_id ?? existing?.tenant_id,
        action:                feeAction,
        performed_by_admin:    adminRow.id,
        performed_by_student:  null,
        note,
      })

    if (logErr) {
      console.error('[CRITICAL] fee_payment_logs insert failed post-update:', logErr.message)
    }

    // 4. STRICTLY AWAIT System Audit Trail
    await appendAuditLog({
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