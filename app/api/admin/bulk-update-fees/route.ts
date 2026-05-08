// app/api/admin/bulk-update-fees/route.ts
// Bulk mark-paid or bulk approve/reject multiple fee installments at once.
import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'

const VALID_ACTIONS = ['mark_paid', 'approve', 'reject', 'mark_pending', 'waive'] as const
type BulkAction = typeof VALID_ACTIONS[number]

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { data: adminRow } = await supabase
      .from('admins')
      .select('id')
      .eq('auth_user_id', user.id)
      .maybeSingle()
    if (!adminRow)
      return NextResponse.json({ error: 'Forbidden. Admin access required.' }, { status: 403 })

    const body = await req.json()
    const ids: string[]  = Array.isArray(body?.ids) ? body.ids.map(String) : []
    const action         = String(body?.action || '') as BulkAction
    const payment_method = body?.payment_method ? String(body.payment_method) : 'cash'
    const approval_note  = body?.approval_note  ? String(body.approval_note)  : null

    if (ids.length === 0)
      return NextResponse.json({ error: 'No installment IDs provided.' }, { status: 400 })
    if (!VALID_ACTIONS.includes(action))
      return NextResponse.json({ error: `Invalid action. Must be one of: ${VALID_ACTIONS.join(', ')}.` }, { status: 400 })

    const now = new Date().toISOString()
    let update: Record<string, unknown> = { updated_at: now }

    switch (action) {
      case 'mark_paid':
        update = { ...update, status: 'paid', paid_at: now, payment_method, payment_request_status: 'APPROVED', approval_note }
        break
      case 'approve':
        update = { ...update, status: 'paid', paid_at: now, payment_method, payment_request_status: 'APPROVED', approval_note }
        break
      case 'reject':
        update = { ...update, payment_request_status: 'REJECTED', approval_note }
        break
      case 'mark_pending':
        update = { ...update, status: 'pending', paid_at: null, payment_request_status: 'NONE' }
        break
      case 'waive':
        update = { ...update, status: 'waived', paid_at: now, payment_request_status: 'APPROVED', approval_note }
        break
    }

    const service = createServiceClient()
    const { error } = await service
      .from('fee_installments')
      .update(update)
      .in('id', ids)

    if (error)
      return NextResponse.json({ error: error.message }, { status: 500 })

    return NextResponse.json({
      success: true,
      updated: ids.length,
      message: `${ids.length} installment(s) updated successfully.`,
    })
  } catch (err) {
    console.error('[bulk-update-fees]', err)
    return NextResponse.json({ error: 'Unexpected server error.' }, { status: 500 })
  }
}
