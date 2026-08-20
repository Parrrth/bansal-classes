// app/api/admin/delete-fee-installment/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { appendAuditLog } from '@/lib/auditLog'

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { data: adminRow } = await supabase
      .from('admins')
      .select('id, tenant_id')
      .eq('auth_user_id', user.id)
      .maybeSingle()
    if (!adminRow)
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    const { installmentId } = await req.json()
    if (!installmentId)
      return NextResponse.json({ error: 'installmentId is required' }, { status: 400 })

    const service = createServiceClient()

    // Fetch label for audit before deleting — scoped to admin's tenant
    const { data: feeRow } = await service
      .from('fee_installments')
      .select('label, amount, student_id')
      .eq('id', installmentId)
      .eq('tenant_id', adminRow.tenant_id)
      .single()

    if (!feeRow)
      return NextResponse.json({ error: 'Installment not found' }, { status: 404 })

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
