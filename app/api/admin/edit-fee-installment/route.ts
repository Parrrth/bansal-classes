// app/api/admin/edit-fee-installment/route.ts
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
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    const body = await req.json()
    const { installmentId, label, due_date, amount, status, notes } = body

    if (!installmentId)
      return NextResponse.json({ error: 'installmentId is required' }, { status: 400 })

    const rawStatus = String(status || '').toLowerCase()
    const validStatuses = ['pending', 'paid', 'overdue', 'waived']
    const resolvedStatus = validStatuses.includes(rawStatus) ? rawStatus : 'pending'
    const paid_at = resolvedStatus === 'paid' ? new Date().toISOString() : null

    const updatePayload: Record<string, unknown> = {}
    if (label     !== undefined) updatePayload.label    = String(label).trim()
    if (due_date  !== undefined) updatePayload.due_date = String(due_date).trim()
    if (amount    !== undefined) updatePayload.amount   = Number(amount)
    if (status    !== undefined) { updatePayload.status = resolvedStatus; updatePayload.paid_at = paid_at }
    if (notes     !== undefined) updatePayload.notes    = notes ? String(notes).trim() : null

    const { error } = await service
      .from('fee_installments')
      .update(updatePayload)
      .eq('id', installmentId)
      .eq('tenant_id', adminRow.tenant_id)

    if (error)
      return NextResponse.json({ error: error.message }, { status: 500 })

    // ── fee_payment_logs (financial audit trail) ────────────────────────────
    let feeAction = 'edited'
    if (updatePayload.status) {
      if (updatePayload.status === 'paid')    feeAction = 'marked_paid'
      else if (updatePayload.status === 'waived')  feeAction = 'waived'
      else if (updatePayload.status === 'overdue') feeAction = 'marked_overdue'
      else feeAction = `status_changed_to_${updatePayload.status}`
    }

    const logParts = [
      updatePayload.label    ? `Label: ${updatePayload.label}`       : null,
      updatePayload.amount   ? `Amount: ${updatePayload.amount}`     : null,
      updatePayload.due_date ? `Due: ${updatePayload.due_date}`      : null,
      updatePayload.status   ? `Status → ${updatePayload.status}`    : null,
      updatePayload.notes    ? `Notes: ${updatePayload.notes}`       : null,
    ].filter(Boolean).join(' | ')

    service
      .from('fee_payment_logs')
      .insert({
        fee_installment_id:   installmentId,
        tenant_id:            adminRow.tenant_id,
        action:               feeAction,
        performed_by_admin:   adminRow.id,
        performed_by_student: null,
        note:                 logParts || null,
      })
      .then(({ error: logErr }) => {
        if (logErr) console.error('[edit-fee-installment] fee_payment_logs insert failed:', logErr.message)
      })

    // ── audit_logs (admin action trail) ────────────────────────────────────
    void appendAuditLog({
      tenant_id:      adminRow.tenant_id,
      actor_admin_id: adminRow.id,
      action_type:    'fee_installment_edited',
      target_type:    'fee_installment',
      target_id:      installmentId,
      target_label:   String(label || installmentId),
      metadata:       { changes: updatePayload },
      ip_address: req.headers.get('x-forwarded-for') ?? req.headers.get('x-real-ip') ?? undefined,
      user_agent: req.headers.get('user-agent') ?? undefined,
    })

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[edit-fee-installment]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
