// app/api/admin/bulk-update-fees/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { appendAuditLog } from '@/lib/auditLog'
import { requirePermission } from '@/lib/requireAdmin'
import { concessionColumns, isMissingColumn, loadStudentFees, MIGRATION_HINT } from '@/lib/studentFees'

export async function POST(req: NextRequest) {
  try {
    const { admin: adminRow, error: authError, status: authStatus } = await requirePermission('can_manage_fees')
    if (!adminRow) return NextResponse.json({ error: authError }, { status: authStatus })

    const body = await req.json()
    const ids    = body?.ids
    const action = String(body?.action ?? '')
    const note   = body?.approval_note ? String(body.approval_note).trim() : null

    if (!Array.isArray(ids) || ids.length === 0)
      return NextResponse.json({ error: 'Select at least one installment.' }, { status: 400 })
    if (!['mark_paid', 'waive', 'reject'].includes(action))
      return NextResponse.json({ error: 'action must be mark_paid, waive or reject.' }, { status: 400 })

    const service = createServiceClient()
    const { data: rows, error: rowsError } = await service
      .from('fee_installments')
      .select('id, student_id, status, payment_request_status')
      .in('id', ids)
      .eq('tenant_id', adminRow.tenant_id)
    if (rowsError) return NextResponse.json({ error: rowsError.message }, { status: 500 })

    // Leave alone anything the action does not apply to, so an already-paid
    // installment never has its payment date or method overwritten.
    const eligible = (rows ?? []).filter(r => action === 'reject'
      ? r.payment_request_status === 'REQUESTED'
      : r.status !== 'paid' && r.status !== 'waived')
    if (eligible.length === 0) {
      return NextResponse.json({
        error: action === 'reject'
          ? 'None of the selected installments has a pending request.'
          : 'The selected installments are already paid or waived.',
      }, { status: 400 })
    }

    const now = new Date().toISOString()
    const nextStatus = action === 'mark_paid' ? 'paid' : action === 'waive' ? 'waived' : undefined
    const fees = nextStatus === 'paid'
      ? await loadStudentFees(service, adminRow.tenant_id!, [...new Set(eligible.map(r => r.student_id as string))])
      : []

    const results = await Promise.all(eligible.map(async row => {
      const fee = fees.find(f => f.id === row.id)
      const { error } = await service
        .from('fee_installments')
        .update({
          updated_at: now,
          approval_note: note,
          ...(nextStatus
            ? { status: nextStatus, paid_at: now, payment_request_status: 'APPROVED', rejection_reason: null }
            : { payment_request_status: 'REJECTED', rejection_reason: note }),
          ...(nextStatus === 'paid' ? { payment_method: body?.payment_method || 'cash' } : {}),
          ...(fee ? concessionColumns(fee, nextStatus) : {}),
        })
        .eq('id', row.id)
        .eq('tenant_id', adminRow.tenant_id)
      return { id: row.id, error }
    }))

    const done   = results.filter(r => !r.error).map(r => r.id)
    const failed = results.find(r => r.error)?.error
    const verb   = action === 'mark_paid' ? 'marked paid' : action === 'waive' ? 'waived' : 'rejected'

    if (done.length > 0) {
      const { error: logError } = await service.from('fee_payment_logs').insert(done.map(id => ({
        fee_installment_id: id,
        tenant_id:          adminRow.tenant_id,
        action:             action === 'mark_paid' ? 'marked_paid' : action === 'waive' ? 'waived' : 'payment_request_rejected',
        performed_by_admin: adminRow.id,
        note:               ['Bulk action', note].filter(Boolean).join(' | '),
      })))
      if (logError) console.error('[bulk-update-fees] fee_payment_logs insert failed:', logError.message)
    }

    // ── Audit log ───────────────────────────────────────────
    await appendAuditLog({
      tenant_id:      adminRow.tenant_id,
      actor_admin_id: adminRow.id,
      action_type:    'fee_bulk_updated',
      target_type:    'fee_installment',
      target_label:   `${done.length} installments ${verb}`,
      metadata: {
        count:          done.length,
        action,
        installmentIds: done.slice(0, 20), // cap at 20 for metadata size
      },
      ip_address: req.headers.get('x-forwarded-for') ?? req.headers.get('x-real-ip') ?? undefined,
      user_agent: req.headers.get('user-agent') ?? undefined,
    })

    if (failed) {
      const reason = isMissingColumn(failed) ? MIGRATION_HINT : failed.message
      return NextResponse.json({ error: `${done.length} of ${eligible.length} ${verb}. ${reason}` }, { status: 500 })
    }

    const skipped = ids.length - done.length
    return NextResponse.json({
      success: true,
      updated: done.length,
      message: `${done.length} installment${done.length === 1 ? '' : 's'} ${verb}.${skipped ? ` ${skipped} skipped.` : ''}`,
    })
  } catch (err) {
    console.error('[bulk-update-fees]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
