// app/api/admin/fees/receipt/[installmentId]/route.ts
// Generates and streams a professional fee receipt PDF for a paid installment.
// Accessible by: any admin OR the student who owns the installment.
import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { getReceipt } from '@/lib/receiptData'
import { renderReceiptPdf } from '@/lib/pdf/renderReceiptPdf'
import { FeeReceiptData } from '@/components/pdf/FeeReceiptDocument'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Fetch a remote image as a Buffer so @react-pdf/renderer never makes HTTP calls
// (which hang in the Vercel edge environment for Supabase storage URLs).
async function fetchImageBuffer(url: string): Promise<Buffer | null> {
  try {
    const resp = await fetch(url, { signal: AbortSignal.timeout(5_000) })
    if (!resp.ok) return null
    const ab = await resp.arrayBuffer()
    return Buffer.from(ab)
  } catch {
    return null
  }
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ installmentId: string }> }
) {
  try {
    const { installmentId } = await context.params

    const { data, error, status } = await getReceipt(createServiceClient(), installmentId)
    if (!data) return NextResponse.json({ error }, { status })
    const { receipt, institute, settings } = data
    if (receipt.status !== 'paid') {
      return NextResponse.json({ error: 'Receipt only available for paid installments' }, { status: 400 })
    }

    const day = (value: string | null) => value
      ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })
      : '-'
    const receiptNumber = receipt.receipt_no
    const receiptData: FeeReceiptData = {
      receiptNumber,
      generatedAt:      day(new Date().toISOString()),
      instituteName:    institute.name,
      instituteAddress: institute.address ?? undefined,
      institutePhone:   institute.phone ?? undefined,
      instituteEmail:   institute.email ?? undefined,
      logoBuffer:       settings.show_logo && institute.logo_url ? await fetchImageBuffer(institute.logo_url) : null,
      primaryColor:     institute.primary_color ?? '#1d4ed8',
      // The PDF's built-in font has no rupee sign and prints a stray symbol instead
      currencySymbol:   /^[\x20-\x7e]+$/.test(institute.currency_symbol) ? institute.currency_symbol : 'Rs. ',
      studentName:      receipt.student_name,
      studentCode:      receipt.student_code ?? undefined,
      batchName:        receipt.batch_name ?? undefined,
      feeLabel:         receipt.label ?? `Installment ${receipt.installment_no}`,
      installmentNo:    receipt.installment_no,
      dueDate:          day(receipt.due_date ?? null),
      paidAt:           day(receipt.date),
      amount:           receipt.net,
      paymentMethod:    receipt.payment_method ?? undefined,
      notes:            receipt.discount > 0 ? `Concession of ${receipt.discount} applied to a fee of ${receipt.amount}` : undefined,
      totalFees:        receipt.total,
      totalPaid:        receipt.settled,
      balanceDue:       receipt.balance,
    }

    // ── Render PDF ─────────────────────────────────────────────────────────
    const pdfBuffer = await renderReceiptPdf(receiptData)
    const fileName  = `fee-receipt-${receiptNumber}.pdf`

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        'Content-Type':        'application/pdf',
        'Content-Disposition': `inline; filename="${fileName}"`,
        'Cache-Control':       'no-store',
      },
    })
  } catch (e) {
    console.error('[fee-receipt] fatal error:', e)
    return NextResponse.json({ error: 'Failed to generate receipt' }, { status: 500 })
  }
}
