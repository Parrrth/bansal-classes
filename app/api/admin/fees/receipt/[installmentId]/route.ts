// app/api/admin/fees/receipt/[installmentId]/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { renderReceiptPdf } from '@/lib/pdf/renderReceiptPdf'
import { FeeReceiptData } from '@/components/pdf/FeeReceiptDocument'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type StudentRow = {
  id: string
  name: string                // DB column is `name`, not `full_name`
  student_code: string | null
  auth_user_id: string | null
  batches: { name: string } | null  // batches has no `classes` FK — removed
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ installmentId: string }> }
) {
  try {
    const { installmentId } = await context.params

    const supabase = await createClient()
    const { data: { user }, error: authErr } = await supabase.auth.getUser()
    if (authErr || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    // Fetch installment + student + batch in one query
    // Note: students.name (not full_name), batches has no classes relation
    const { data: inst, error: instErr } = await supabase
      .from('fee_installments')
      .select(`
        id, installment_no, label, due_date, amount, status, paid_at,
        payment_method, notes,
        students (
          id, name, student_code, auth_user_id,
          batches ( name )
        )
      `)
      .eq('id', installmentId)
      .single()

    if (instErr || !inst) {
      return NextResponse.json({ error: 'Installment not found' }, { status: 404 })
    }
    if (inst.status !== 'paid') {
      return NextResponse.json(
        { error: 'Receipt only available for paid installments' },
        { status: 400 }
      )
    }

    const student = (inst.students as unknown) as StudentRow

    // Auth: allow admin OR the student who owns this installment
    const { data: adminCheck } = await supabase
      .from('admins')
      .select('id')
      .eq('auth_user_id', user.id)
      .maybeSingle()
    const isAdmin  = !!adminCheck
    const isOwner  = student?.auth_user_id === user.id
    if (!isAdmin && !isOwner) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Totals across all installments for this student
    const { data: allInst } = await supabase
      .from('fee_installments')
      .select('amount, status')
      .eq('student_id', student.id)

    const totalFees = (allInst ?? []).reduce((s, i) => s + Number(i.amount), 0)
    const totalPaid = (allInst ?? [])
      .filter(i => i.status === 'paid' || i.status === 'waived')
      .reduce((s, i) => s + Number(i.amount), 0)
    const balanceDue = totalFees - totalPaid

    // Tenant branding
    const { data: settings } = await supabase
      .from('tenant_settings')
      .select('institute_name, address, phone, email, logo_url, fee_currency_symbol')
      .maybeSingle()

    const studentCodeShort = student.student_code
      ?? installmentId.slice(0, 6).toUpperCase()
    const receiptNumber = `RCP-${inst.installment_no.toString().padStart(3, '0')}-${studentCodeShort}-${new Date().getFullYear()}`

    const receiptData: FeeReceiptData = {
      receiptNumber,
      generatedAt: new Date().toLocaleDateString('en-IN', {
        day: 'numeric', month: 'long', year: 'numeric',
        hour: '2-digit', minute: '2-digit',
      }),
      instituteName:    settings?.institute_name    ?? 'Bansal Classes',
      instituteAddress: settings?.address           ?? undefined,
      institutePhone:   settings?.phone             ?? undefined,
      instituteEmail:   settings?.email             ?? undefined,
      logoUrl:          settings?.logo_url          ?? undefined,
      studentName:  student.name,                    // fixed: was full_name
      studentCode:  student.student_code ?? undefined,
      batchName:    student.batches?.name ?? undefined,
      className:    undefined,                       // no classes table on batches
      feeLabel:     inst.label ?? `Installment ${inst.installment_no}`,
      installmentNo: inst.installment_no,
      dueDate: new Date(inst.due_date).toLocaleDateString('en-IN', {
        day: 'numeric', month: 'short', year: 'numeric',
      }),
      paidAt: inst.paid_at
        ? new Date(inst.paid_at).toLocaleDateString('en-IN', {
            day: 'numeric', month: 'short', year: 'numeric',
          })
        : '—',
      amount:        Number(inst.amount),
      paymentMethod: (inst as unknown as { payment_method?: string }).payment_method ?? undefined,
      notes:         inst.notes ?? undefined,
      totalFees,
      totalPaid,
      balanceDue,
      currencySymbol: settings?.fee_currency_symbol ?? '₹',
    }

    const pdfBuffer = await renderReceiptPdf(receiptData)
    const fileName  = `fee-receipt-${receiptNumber}.pdf`

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        'Content-Type':        'application/pdf',
        'Content-Disposition': `attachment; filename="${fileName}"`,
        'Cache-Control':       'no-store',
      },
    })
  } catch (e) {
    console.error('[fee-receipt] error:', e)
    return NextResponse.json({ error: 'Failed to generate receipt' }, { status: 500 })
  }
}
