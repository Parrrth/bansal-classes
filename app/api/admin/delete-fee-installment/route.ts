// app/api/admin/delete-fee-installment/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { appendAuditLog } from '@/lib/auditLog'
import { requirePermission } from '@/lib/requireAdmin'

export async function POST(req: NextRequest) {
  try {
    const { admin: adminRow, error: authError, status: authStatus } = await requirePermission('can_manage_fees')
    if (!adminRow) return NextResponse.json({ error: authError }, { status: authStatus })

    const { installmentId } = await req.json()
    if (!installmentId)
      return NextResponse.json({ error: 'installmentId is required' }, { status: 400 })

    const service = createServiceClient()

    // Fetch label for audit before deleting — scoped to admin's tenant
    const { data: feeRow } = await service
      .from('fee_installments')
      .select('label, amount, status, paid_at, student_id')
      .eq('id', installmentId)
      .eq('tenant_id', adminRow.tenant_id)
      .single()

    if (!feeRow)
      return NextResponse.json({ error: 'Installment not found' }, { status: 404 })

    // Payment logs point at the installment, so they have to go first
    const { error: logError } = await service
      .from('fee_payment_logs')
      .delete()
      .eq('fee_installment_id', installmentId)
      .eq('tenant_id', adminRow.tenant_id)
    if (logError)
      return NextResponse.json({ error: logError.message }, { status: 500 })

    const { error } = await service
      .from('fee_installments')
      .delete()
      .eq('id', installmentId)
      .eq('tenant_id', adminRow.tenant_id)

    if (error)
      return NextResponse.json({ error: error.message }, { status: 500 })

    // ── Audit log ───────────────────────────────────────────
    void appendAuditLog({
      tenant_id:      adminRow.tenant_id,
      actor_admin_id: adminRow.id,
      action_type:    'fee_installment_deleted',
      target_type:    'fee_installment',
      target_id:      installmentId,
      target_label:   feeRow?.label ?? installmentId,
      metadata: {
        student_id: feeRow?.student_id ?? null,
        amount:     feeRow?.amount ?? null,
        status:     feeRow?.status ?? null,
        paid_at:    feeRow?.paid_at ?? null,
      },
      ip_address: req.headers.get('x-forwarded-for') ?? req.headers.get('x-real-ip') ?? undefined,
      user_agent: req.headers.get('user-agent') ?? undefined,
    })

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[delete-fee-installment]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
