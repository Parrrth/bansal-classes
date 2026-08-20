// app/api/admin/generate-batch-fees/route.ts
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
      return NextResponse.json({ error: 'Forbidden. Admin access required.' }, { status: 403 })

    const body = await req.json()
    const batch_id       = String(body?.batch_id || '').trim()
    const label          = String(body?.label || '').trim()
    const due_date       = String(body?.due_date || '').trim()
    const installment_no = Number(body?.installment_no)
    const default_amount = Number(body?.default_amount)
    const overrides: Record<string, { amount?: number; due_date?: string }> = body?.overrides ?? {}
    const notes = body?.notes ? String(body.notes).trim() : null

    if (!batch_id)    return NextResponse.json({ error: 'batch_id is required.' }, { status: 400 })
    if (!label)       return NextResponse.json({ error: 'label is required.' }, { status: 400 })
    if (!due_date)    return NextResponse.json({ error: 'due_date is required.' }, { status: 400 })
    if (isNaN(installment_no) || installment_no <= 0)
      return NextResponse.json({ error: 'installment_no must be a positive number.' }, { status: 400 })
    if (isNaN(default_amount) || default_amount < 0)
      return NextResponse.json({ error: 'default_amount must be a non-negative number.' }, { status: 400 })

    const service = createServiceClient()

    const { data: students, error: studentsError } = await service
      .from('students')
      .select('id')
      .eq('batch_id', batch_id)
      .eq('account_status', 'ACTIVE')
      .eq('tenant_id', adminRow.tenant_id)

    if (studentsError)
      return NextResponse.json({ error: studentsError.message }, { status: 500 })
    if (!students || students.length === 0)
      return NextResponse.json({ error: 'No active students found in this batch.' }, { status: 400 })

    const studentIds = students.map((s: { id: string }) => s.id)

    const { data: existing } = await service
      .from('fee_installments')
      .select('student_id')
      .in('student_id', studentIds)
      .eq('installment_no', installment_no)

    const alreadyHas = new Set((existing ?? []).map(e => e.student_id))

    const rows = students
      .filter((s: { id: string }) => !alreadyHas.has(s.id))
      .map((s: { id: string }) => {
        const ov = overrides[s.id] ?? {}
        return {
          student_id:             s.id,
          installment_no,
          label,
          due_date:               ov.due_date ?? due_date,
          amount:                 ov.amount   ?? default_amount,
          status:                 'pending',
          paid_at:                null,
          payment_request_status: 'NONE',
          notes,
          tenant_id:              adminRow.tenant_id,
        }
      })

    if (rows.length === 0)
      return NextResponse.json({
        error: `All students in this batch already have installment #${installment_no}.`,
      }, { status: 400 })

    const { error: insertError } = await service
      .from('fee_installments')
      .insert(rows)

    if (insertError)
      return NextResponse.json({ error: insertError.message }, { status: 500 })

    // ── Audit log ───────────────────────────────────────────
    void appendAuditLog({
      tenant_id:      adminRow.tenant_id,
      actor_admin_id: adminRow.id,
      action_type:    'fee_batch_generated',
      target_type:    'batch',
      target_id:      batch_id,
      target_label:   `${label} — batch ${batch_id}`,
      metadata: {
        batch_id,
        label,
        installment_no,
        default_amount,
        generated:  rows.length,
        skipped:    students.length - rows.length,
      },
      ip_address: req.headers.get('x-forwarded-for') ?? req.headers.get('x-real-ip') ?? undefined,
      user_agent: req.headers.get('user-agent') ?? undefined,
    })

    return NextResponse.json({
      success: true,
      generated: rows.length,
      skipped:   students.length - rows.length,
      message: `Generated ${rows.length} installment${rows.length !== 1 ? 's' : ''}.${
        students.length - rows.length > 0
          ? ` ${students.length - rows.length} skipped (already existed).`
          : ''
      }`,
    })
  } catch (err) {
    console.error('[generate-batch-fees]', err)
    return NextResponse.json({ error: 'Unexpected server error.' }, { status: 500 })
  }
}
