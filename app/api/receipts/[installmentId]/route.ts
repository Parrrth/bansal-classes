// GET /api/receipts/:installmentId
// Receipt data for a paid or waived installment. Open to admins of the institute
// that owns it and to the student it belongs to.
import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { getReceipt } from '@/lib/receiptData'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ installmentId: string }> }) {
  try {
    const { installmentId } = await params
    const { data, error, status } = await getReceipt(createServiceClient(), installmentId)
    return NextResponse.json(data ?? { error }, { status, headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    console.error('[receipts]', err)
    return NextResponse.json({ error: 'Could not load the receipt.' }, { status: 500 })
  }
}
