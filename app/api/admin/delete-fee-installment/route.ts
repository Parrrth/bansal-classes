// app/api/admin/delete-fee-installment/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  try {
    const { id } = await req.json()

    if (!id) {
      return NextResponse.json({ error: 'id is required' }, { status: 400 })
    }

    const supabase = await createClient()

    // Safety check: only allow deleting pending installments
    const { data: existing, error: fetchErr } = await supabase
      .from('fee_installments')
      .select('id, status, amount, student_id')
      .eq('id', id)
      .single()

    if (fetchErr || !existing) {
      return NextResponse.json({ error: 'Installment not found' }, { status: 404 })
    }

    if (existing.status === 'paid') {
      return NextResponse.json(
        { error: 'Cannot delete a paid installment. Change status to pending first if this was recorded in error.' },
        { status: 403 }
      )
    }
    if (existing.status === 'waived') {
      return NextResponse.json(
        { error: 'Cannot delete a waived installment. Contact a super-admin if this was recorded in error.' },
        { status: 403 }
      )
    }

    const { error: delErr } = await supabase
      .from('fee_installments')
      .delete()
      .eq('id', id)

    if (delErr) {
      console.error('[delete-fee-installment]', delErr)
      return NextResponse.json({ error: delErr.message }, { status: 500 })
    }

    return NextResponse.json({ message: 'Installment deleted' })
  } catch (err) {
    console.error('[delete-fee-installment] Unexpected:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
