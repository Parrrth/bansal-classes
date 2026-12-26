// lib/studentFees.ts
// Server-side: loads fee rows together with the concessions that apply to them.
import type { SupabaseClient } from '@supabase/supabase-js'
import { applyConcessions, type Concession, type FeeForConcession } from '@/lib/concessions'

export type FeeRow = FeeForConcession & {
  tenant_id: string
  due_date: string
  paid_at: string | null
  payment_method: string | null
  approval_note: string | null
  payment_request_status: string
  payment_request_note: string | null
  rejection_reason: string | null
  notes: string | null
}

export const MIGRATION_HINT =
  'This needs the latest database update. Run supabase/migrations/20261226_concessions_receipts_permissions.sql in Supabase, then try again.'

/** True when Postgres/PostgREST is complaining that a column does not exist yet. */
export function isMissingColumn(error: { code?: string } | null) {
  return error?.code === 'PGRST204' || error?.code === '42703'
}

export async function loadStudentFees(service: SupabaseClient, tenantId: string, studentIds: string[]) {
  const [fees, concessions] = await Promise.all([
    service.from('fee_installments').select('*').eq('tenant_id', tenantId).in('student_id', studentIds).order('installment_no'),
    service.from('fee_concessions').select('*').eq('tenant_id', tenantId).in('student_id', studentIds),
  ])
  if (fees.error) throw new Error(fees.error.message)
  if (concessions.error) throw new Error(concessions.error.message)
  return applyConcessions((fees.data ?? []) as FeeRow[], (concessions.data ?? []) as Concession[])
}

/**
 * Columns to write when an installment changes status, so that a paid installment
 * records the concession it was paid with and a reverted one releases it.
 * Omits the column entirely when there is nothing to record.
 */
export function concessionColumns(
  fee: { status: string; breakdown: Record<string, number>; concession_breakdown?: Record<string, number> | null },
  nextStatus: string | undefined,
): { concession_breakdown?: Record<string, number> } {
  if (!nextStatus || nextStatus === fee.status) return {}
  if (nextStatus === 'paid') return Object.keys(fee.breakdown).length ? { concession_breakdown: fee.breakdown } : {}
  return Object.keys(fee.concession_breakdown ?? {}).length ? { concession_breakdown: {} } : {}
}
