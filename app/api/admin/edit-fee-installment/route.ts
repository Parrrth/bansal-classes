// app/api/admin/edit-fee-installment/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  try {
    const { id, label, due_date, amount, notes } = await req.json()

    if (!id) {
      return NextResponse.json({ error: 'id is required' }, { status: 400 })
    }

    const supabase = await createClient()

    // Only allow editing fields that don't affect payment status
    const updates: Record<string, unknown> = {}
    if (label    !== undefined) updates.label    = label
    if (due_date !== undefined) updates.due_date = due_date
    if (amount   !== undefined) updates.amount   = Number(amount)
    if (notes    !== undefined) updates.notes    = notes || null

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: 'No fields to update' }, { status: 400 })
    }

    const { error } = await supabase
      .from('fee_installments')
      .update(updates)
      .eq('id', id)

    if (error) {
      console.error('[edit-fee-installment]', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ message: 'Installment updated successfully' })
  } catch (err) {
    console.error('[edit-fee-installment] Unexpected:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
