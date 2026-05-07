// app/api/admin/update-fee-installment/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'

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
    const id = String(body?.id || '').trim()
    const status =
      String(body?.status || '').toUpperCase() === 'PAID' ? 'PAID' : 'UNPAID'

    if (!id)
      return NextResponse.json({ error: 'Installment id is required.' }, { status: 400 })

    const paid_at = status === 'PAID' ? new Date().toISOString() : null

    const service = createServiceClient()
    const { error } = await service
      .from('fee_installments')
      .update({ status, paid_at, updated_at: new Date().toISOString() })
      .eq('id', id)

    if (error)
      return NextResponse.json({ error: error.message }, { status: 500 })

    return NextResponse.json({ success: true, message: 'Fee installment updated successfully.' })
  } catch (error) {
    console.error('[update-fee-installment]', error)
    return NextResponse.json({ error: 'Unexpected server error while updating fee installment.' }, { status: 500 })
  }
}
