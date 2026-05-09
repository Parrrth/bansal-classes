// app/api/admin/apply-fee-template/route.ts
// Generates fee_installments for all active students in a batch from a saved template.
// Skips students who already have that installment_no (duplicate guard).
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  try {
    const { template_id } = await req.json()

    if (!template_id) {
      return NextResponse.json({ error: 'template_id is required' }, { status: 400 })
    }

    const supabase = await createClient()

    // Load template + its installments
    const { data: tpl, error: tplErr } = await supabase
      .from('fee_templates')
      .select('id, name, batch_id, fee_template_installments(installment_no, label, amount, due_offset_days)')
      .eq('id', template_id)
      .single()

    if (tplErr || !tpl) {
      return NextResponse.json({ error: 'Template not found' }, { status: 404 })
    }

    if (!tpl.batch_id) {
      return NextResponse.json({ error: 'Template has no batch assigned. Please assign a batch before applying.' }, { status: 400 })
    }

    // Load active students in batch
    const { data: students, error: stuErr } = await supabase
      .from('students')
      .select('id')
      .eq('batch_id', tpl.batch_id)
      .eq('account_status', 'ACTIVE')

    if (stuErr || !students || students.length === 0) {
      return NextResponse.json({ error: 'No active students found in this batch.' }, { status: 400 })
    }

    const templateInstallments: { installment_no: number; label: string; amount: number; due_offset_days: number }[] =
      tpl.fee_template_installments ?? []

    if (templateInstallments.length === 0) {
      return NextResponse.json({ error: 'Template has no installments defined.' }, { status: 400 })
    }

    const today = new Date()
    let created = 0
    let skipped = 0

    for (const student of students) {
      for (const ins of templateInstallments) {
        // Duplicate guard
        const { data: existing } = await supabase
          .from('fee_installments')
          .select('id')
          .eq('student_id', student.id)
          .eq('installment_no', ins.installment_no)
          .limit(1)

        if (existing && existing.length > 0) {
          skipped++
          continue
        }

        const dueDate = new Date(today)
        dueDate.setDate(dueDate.getDate() + ins.due_offset_days)

        const { error: insErr } = await supabase
          .from('fee_installments')
          .insert({
            student_id:             student.id,
            installment_no:         ins.installment_no,
            label:                  ins.label,
            amount:                 ins.amount,
            due_date:               dueDate.toISOString().split('T')[0],
            status:                 'pending',
            payment_request_status: 'NONE',
          })

        if (!insErr) created++
      }
    }

    return NextResponse.json({
      message: `Template "${tpl.name}" applied. ${created} installment${created !== 1 ? 's' : ''} created, ${skipped} skipped (already exist).`,
      created,
      skipped,
    })
  } catch (err) {
    console.error('[apply-fee-template] Unexpected:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
