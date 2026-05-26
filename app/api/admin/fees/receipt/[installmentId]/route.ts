// app/api/admin/fees/receipt/[installmentId]/route.ts
// Generates and streams a professional fee receipt PDF for a paid installment.
// Accessible by: any admin OR the student who owns the installment.
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { renderReceiptPdf } from '@/lib/pdf/renderReceiptPdf'
import { FeeReceiptData } from '@/components/pdf/FeeReceiptDocument'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type StudentRow = {
  id:             string
  name:           string
  student_code:   string | null
  auth_user_id:   string | null
  batches:        { name: string } | null
}

// Explicit type for the settings row so TypeScript doesn't widen {} on null-coalesce.
type SettingsRow = {
  institute_name:       string | null
  address:              string | null
  phone:                string | null
  email:                string | null
  logo_url:             string | null
  fee_currency_symbol:  string | null
  fee_currency:         string | null
  primary_color:        string | null
}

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

    const supabase = await createClient()
    const { data: { user }, error: authErr } = await supabase.auth.getUser()
    if (authErr || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // ── 1. Fetch installment + student + batch ──────────────────────────────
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

    const student = inst.students as unknown as StudentRow

    // ── 2. Auth check ────────────────────────────────────────────────────────
    const { data: adminCheck } = await supabase
      .from('admins')
      .select('id')
      .eq('auth_user_id', user.id)
      .maybeSingle()
    const isAdmin = !!adminCheck
    const isOwner = student?.auth_user_id === user.id
    if (!isAdmin && !isOwner) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // ── 3. Totals for this student ───────────────────────────────────────────
    const { data: allInst } = await supabase
      .from('fee_installments')
      .select('amount, status')
      .eq('student_id', student.id)

    const totalFees = (allInst ?? []).reduce((s, i) => s + Number(i.amount), 0)
    const totalPaid = (allInst ?? [])
      .filter(i => i.status === 'paid' || i.status === 'waived')
      .reduce((s, i) => s + Number(i.amount), 0)
    const balanceDue = totalFees - totalPaid

    // ── 4. Tenant branding ────────────────────────────────────────────────────
    // Cast to SettingsRow | null first so TS knows the shape, then null-coalesce.
    const { data: rawSettings } = await supabase
      .from('tenant_settings')
      .select('institute_name, address, phone, email, logo_url, fee_currency_symbol, fee_currency, primary_color')
      .maybeSingle()
    const settings: SettingsRow = (rawSettings as SettingsRow | null) ?? {
      institute_name:      null,
      address:             null,
      phone:               null,
      email:               null,
      logo_url:            null,
      fee_currency_symbol: null,
      fee_currency:        null,
      primary_color:       null,
    }

    // Fetch logo as buffer to avoid CORS / renderer hang on Supabase storage URLs
    const logoBuffer = settings.logo_url
      ? await fetchImageBuffer(settings.logo_url)
      : null

    // Currency name from code (for amount-in-words)
    const currencyNames: Record<string, string> = {
      INR: 'Rupees', USD: 'Dollars', EUR: 'Euros', GBP: 'Pounds', AED: 'Dirhams',
    }
    const currencyName = currencyNames[settings.fee_currency ?? 'INR'] ?? 'Rupees'

    // ── 5. Build receipt number ───────────────────────────────────────────────
    const year = new Date().getFullYear()
    const code = student.student_code ?? installmentId.slice(0, 6).toUpperCase()
    const receiptNumber = `RCP-${year}-${code}-${inst.installment_no.toString().padStart(3, '0')}`

    // ── 6. Assemble receipt data ──────────────────────────────────────────────
    const receiptData: FeeReceiptData = {
      receiptNumber,
      generatedAt: new Date().toLocaleDateString('en-IN', {
        day: 'numeric', month: 'long', year: 'numeric',
        hour: '2-digit', minute: '2-digit',
      }),

      // Branding — all from settings, nothing hardcoded
      instituteName:    settings.institute_name    ?? 'Bansal Classes',
      instituteAddress: settings.address           ?? undefined,
      institutePhone:   settings.phone             ?? undefined,
      instituteEmail:   settings.email             ?? undefined,
      logoBuffer:       logoBuffer,
      primaryColor:     settings.primary_color     ?? '#1d4ed8',
      currencySymbol:   settings.fee_currency_symbol ?? '₹',
      currencyName,

      // Student
      studentName:  student.name,
      studentCode:  student.student_code ?? undefined,
      batchName:    student.batches?.name ?? undefined,
      className:    undefined,

      // Installment
      feeLabel:      inst.label ?? `Installment ${inst.installment_no}`,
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

      // Totals
      totalFees,
      totalPaid,
      balanceDue,
    }

    // ── 7. Render PDF ─────────────────────────────────────────────────────────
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
