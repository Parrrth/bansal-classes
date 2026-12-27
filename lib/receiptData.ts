// lib/receiptData.ts
// Server-side: everything needed to print a receipt, using the settings of the
// institute that owns the installment (not whichever institute comes first).
import type { SupabaseClient } from '@supabase/supabase-js'
import { requireAdmin } from '@/lib/requireAdmin'
import { featureBlocked, studentBlocked } from '@/lib/tenantAccess'
import { loadStudentFees } from '@/lib/studentFees'
import { parseReceiptSettings, receiptNumber, type FullReceipt } from '@/lib/receipt'

type Result = { data: FullReceipt; error: null; status: 200 } | { data: null; error: string; status: number }
const fail = (status: number, error: string): Result => ({ data: null, error, status })

export async function getReceipt(service: SupabaseClient, installmentId: string): Promise<Result> {
  // supabase here is the cookie client: requireAdmin also gives us the signed-in user
  const { admin, supabase } = await requireAdmin()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return fail(401, 'Unauthorized')

  const { data: fee } = await service
    .from('fee_installments')
    .select('id, tenant_id, student_id, students(name, student_code, auth_user_id, batches(name))')
    .eq('id', installmentId)
    .maybeSingle()
  const student = fee?.students as unknown as {
    name: string | null; student_code: string | null; auth_user_id: string | null; batches: { name: string } | null
  } | null

  // Same answer for "missing" and "not yours", so ids cannot be probed
  const allowed = !!fee && !!student && (admin ? admin.tenant_id === fee.tenant_id : student.auth_user_id === user.id)
  if (!allowed) return fail(404, 'Installment not found')
  const blocked = admin ? await featureBlocked(service, fee.tenant_id, 'fees') : await studentBlocked(service, fee.tenant_id, 'fees')
  if (blocked) return fail(blocked.status, blocked.error)

  const [fees, { data: tenant, error: tenantError }] = await Promise.all([
    loadStudentFees(service, fee.tenant_id, [fee.student_id]),
    service.from('tenant_settings').select('*').eq('id', fee.tenant_id).single(),
  ])
  if (tenantError) return fail(500, tenantError.message)

  const own = fees.find(f => f.id === installmentId)!
  if (own.status !== 'paid' && own.status !== 'waived') {
    return fail(400, 'A receipt is only available once the installment is paid or waived.')
  }

  const settings = parseReceiptSettings(tenant.receipt_settings)
  const total    = fees.reduce((s, f) => s + f.net, 0)
  const balance  = fees.filter(f => f.status !== 'paid' && f.status !== 'waived').reduce((s, f) => s + f.net, 0)

  return {
    error: null,
    status: 200,
    data: {
      settings,
      institute: {
        name: tenant.name, tagline: tenant.tagline, address: tenant.address, phone: tenant.phone,
        email: tenant.email, logo_url: tenant.logo_url, primary_color: tenant.primary_color,
        currency_symbol: tenant.fee_currency_symbol || '₹',
      },
      receipt: {
        receipt_no: receiptNumber(settings.prefix, own, student.student_code),
        status: own.status, date: own.paid_at, due_date: own.due_date,
        student_name: student.name ?? 'Student', student_code: student.student_code,
        batch_name: student.batches?.name ?? null,
        installment_no: own.installment_no, label: own.label,
        amount: Number(own.amount), discount: own.discount, net: own.net,
        payment_method: own.payment_method, note: own.approval_note,
        total, settled: total - balance, balance,
      },
    },
  }
}
