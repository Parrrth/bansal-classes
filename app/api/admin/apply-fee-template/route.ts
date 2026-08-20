// app/api/admin/apply-fee-template/route.ts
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
    // Support both camelCase (legacy) and snake_case (current page payload)
    const studentIds   = body.studentIds   ?? body.student_ids
    const templateId   = body.templateId   ?? body.template_id
    const installments = body.installments

    if (!Array.isArray(studentIds) || studentIds.length === 0)
      return NextResponse.json({ error: 'studentIds array is required' }, { status: 400 })
    if (!Array.isArray(installments) || installments.length === 0)
      return NextResponse.json({ error: 'installments array is required' }, { status: 400 })

    const service = createServiceClient()

    const rows = studentIds.flatMap((sid: string) =>
      installments.map((inst: Record<string, unknown>) => ({
        student_id:     sid,
        installment_no: inst.installment_no,
        label:          inst.label,
        due_date:       inst.due_date,
        amount:         inst.amount,
        status:         'pending',
        payment_request_status: 'NONE',
        tenant_id:      adminRow.tenant_id,
      }))
    )

    const { error } = await service.from('fee_installments').insert(rows)
    if (error)
      return NextResponse.json({ error: error.message }, { status: 500 })

    // ── Audit log ───────────────────────────────────────────
    void appendAuditLog({
      tenant_id:      adminRow.tenant_id,
      actor_admin_id: adminRow.id,
      action_type:    'fee_template_applied',
      target_type:    'fee_template',
      target_id:      templateId ?? undefined,
      target_label:   `Template applied to ${studentIds.length} student(s)`,
      metadata: {
        student_count:      studentIds.length,
        installment_count:  installments.length,
        total_rows_created: rows.length,
        template_id:        templateId ?? null,
      },
      ip_address: req.headers.get('x-forwarded-for') ?? req.headers.get('x-real-ip') ?? undefined,
      user_agent: req.headers.get('user-agent') ?? undefined,
    })

    return NextResponse.json({ success: true, inserted: rows.length })
  } catch (err) {
    console.error('[apply-fee-template]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
