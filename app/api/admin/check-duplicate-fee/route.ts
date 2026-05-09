// app/api/admin/check-duplicate-fee/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  try {
    const { student_id, installment_no } = await req.json()

    if (!student_id || installment_no == null) {
      return NextResponse.json({ error: 'student_id and installment_no are required' }, { status: 400 })
    }

    const supabase = await createClient()

    const { data, error } = await supabase
      .from('fee_installments')
      .select('id')
      .eq('student_id', student_id)
      .eq('installment_no', installment_no)
      .limit(1)

    if (error) {
      console.error('[check-duplicate-fee]', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ duplicate: (data?.length ?? 0) > 0 })
  } catch (err) {
    console.error('[check-duplicate-fee] Unexpected:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
