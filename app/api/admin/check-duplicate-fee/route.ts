// app/api/admin/check-duplicate-fee/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  try {
    const { student_id, installment_no } = await req.json()

    if (!student_id || installment_no == null) {
      return NextResponse.json({ error: 'student_id and installment_no are required' }, { status: 400 })
    }

    const supabase = await createClient()

    // ── Auth: require authenticated admin ─────────────────────────────────────
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    // ── Resolve admin's tenant_id ─────────────────────────────────────────────
    const { data: adminRow } = await supabase
      .from('admins')
      .select('id, tenant_id')
      .eq('auth_user_id', user.id)
      .maybeSingle()
    if (!adminRow) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    // ── Defense in depth: use the user-scoped client so RLS also applies ─────
    const { data, error } = await supabase
      .from('fee_installments')
      .select('id')
      .eq('student_id', student_id)
      .eq('installment_no', installment_no)
      .eq('tenant_id', adminRow.tenant_id)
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