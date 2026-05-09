// app/api/admin/check-duplicate-fee/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { student_id, installment_no } = await req.json()

  if (!student_id || installment_no == null) {
    return NextResponse.json({ error: 'Missing fields' }, { status: 400 })
  }

  const { data, error } = await supabase
    .from('fee_installments')
    .select('id')
    .eq('student_id', student_id)
    .eq('installment_no', installment_no)
    .maybeSingle()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ duplicate: !!data })
}
