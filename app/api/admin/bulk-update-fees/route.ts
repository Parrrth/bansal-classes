// app/api/admin/bulk-update-fees/route.ts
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

    const body = await req.json()
    const { installmentIds, status, paid_at } = body

    if (!Array.isArray(installmentIds) || installmentIds.length === 0)
      return NextResponse.json({ error: 'installmentIds array is required' }, { status: 400 })

    const validStatuses = ['pending', 'paid', 'overdue', 'waived']
    const resolvedStatus = validStatuses.includes(String(status).toLowerCase())
      ? String(status).toLowerCase() : 'pending'

    const updatePayload: Record<string, unknown> = { status: resolvedStatus }
    if (resolvedStatus === 'paid') {
      updatePayload.paid_at = paid_at ?? new Date().toISOString()
    } else {
      updatePayload.paid_at = null
    }

    const service = createServiceClient()
    const { error } = await service
      .from('fee_installments')
      .update(updatePayload)
      .in('id', installmentIds)
      .eq('tenant_id', adminRow.tenant_id)

    if (error)
      return NextResponse.json({ error: error.message }, { status: 500 })

    // ── Audit log ───────────────────────────────────────────
    void appendAuditLog({
      tenant_id:      adminRow.tenant_id,
      actor_admin_id: adminRow.id,
      action_type:    'fee_bulk_updated',
      target_type:    'fee_installment',
      target_label:   `${installmentIds.length} installments → ${resolvedStatus}`,
      metadata: {
        count:          installmentIds.length,
        new_status:     resolvedStatus,
        installmentIds: installmentIds.slice(0, 20), // cap at 20 for metadata size
      },
      ip_address: req.headers.get('x-forwarded-for') ?? req.headers.get('x-real-ip') ?? undefined,
      user_agent: req.headers.get('user-agent') ?? undefined,
    })

    return NextResponse.json({ success: true, updated: installmentIds.length })
  } catch (err) {
    console.error('[bulk-update-fees]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
