// app/api/admin/fees/receipt/[installmentId]/route.ts
// Streams a PDF fee receipt for a given installmentId.
// Accessible by admin (server-side auth check) and by the student who owns that installment.
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import React from 'react'
import { renderToBuffer } from '@react-pdf/renderer'
import FeeReceiptDocument, { FeeReceiptData } from '@/components/pdf/FeeReceiptDocument'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(
  req: NextRequest,
  { params }: { params: { installmentId: string } }
) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: authErr } = await supabase.auth.getUser()
    if (authErr || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const installmentId = params.installmentId

    // Fetch installment + student + batch/class in one query
    const { data: inst, error: instErr } = await supabase
      .from('fee_installments')
      .select(`
        id, installment_no, label, due_date, amount, status, paid_at, payment_method, notes,
        students (
          id, full_name, student_code, auth_user_id,
          batches ( name, classes ( name ) )
        )
      `)
      .eq('id', installmentId)
      .single()

    if (instErr || !inst) return NextResponse.json({ error: 'Installment not found' }, { status: 404 })
    if (inst.status !== 'paid') return NextResponse.json({ error: 'Receipt only available for paid installments' }, { status: 400 })

    const student = inst.students as Record<string, unknown>
    // Allow access if admin OR if this is the student's own installment
    const { data: adminCheck } = await supabase.from('admins').select('id').eq('auth_user_id', user.id).maybeSingle()
    const isAdmin = !!adminCheck
    const isOwner = student?.auth_user_id === user.id
    if (!isAdmin && !isOwner) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    // Fetch all installments for this student to compute totals
    const { data: allInst } = await supabase
      .from('fee_installments')
      .select('amount, status')
      .eq('student_id', (student as { id: string }).id)

    const totalFees = (allInst ?? []).reduce((s: number, i: { amount: number }) => s + Number(i.amount), 0)
    const totalPaid = (allInst ?? []).filter((i: { status: string }) => i.status === 'paid' || i.status === 'waived').reduce((s: number, i: { amount: number }) => s + Number(i.amount), 0)
    const balanceDue = totalFees - totalPaid

    // Fetch tenant settings for branding
    const { data: settings } = await supabase
      .from('tenant_settings')
      .select('institute_name, address, phone, email, logo_url, fee_currency_symbol')
      .maybeSingle()

    const batch = (student as { batches?: { name?: string; classes?: { name?: string } } }).batches
    const receiptNumber = `RCP-${inst.installment_no.toString().padStart(3, '0')}-${(student as { student_code?: string }).student_code ?? installmentId.slice(0, 6).toUpperCase()}-${new Date().getFullYear()}`

    const receiptData: FeeReceiptData = {
      receiptNumber,
      generatedAt: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
      instituteName: settings?.institute_name ?? 'Bansal Classes',
      instituteAddress: settings?.address ?? undefined,
      institutePhone: settings?.phone ?? undefined,
      instituteEmail: settings?.email ?? undefined,
      logoUrl: settings?.logo_url ?? undefined,
      studentName: (student as { full_name: string }).full_name,
      studentCode: (student as { student_code?: string }).student_code ?? undefined,
      batchName: batch?.name ?? undefined,
      className: batch?.classes?.name ?? undefined,
      feeLabel: inst.label ?? `Installment ${inst.installment_no}`,
      installmentNo: inst.installment_no,
      dueDate: new Date(inst.due_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
      paidAt: inst.paid_at ? new Date(inst.paid_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—',
      amount: Number(inst.amount),
      paymentMethod: (inst as { payment_method?: string }).payment_method ?? undefined,
      notes: inst.notes ?? undefined,
      totalFees,
      totalPaid,
      balanceDue,
      currencySymbol: settings?.fee_currency_symbol ?? '₹',
    }

    const pdfBuffer = await renderToBuffer(
      React.createElement(FeeReceiptDocument, { data: receiptData })
    )

    const fileName = `fee-receipt-${receiptNumber}.pdf`
    return new NextResponse(pdfBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${fileName}"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (e) {
    console.error('[fee-receipt] error:', e)
    return NextResponse.json({ error: 'Failed to generate receipt' }, { status: 500 })
  }
}
