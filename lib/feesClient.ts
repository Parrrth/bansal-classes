// lib/feesClient.ts
// Browser-side: every fee row the signed-in admin can see, with concessions applied.
import { createClient } from '@/lib/supabase/client'
import { applyConcessions, type AppliedConcession, type Concession, type FeeForConcession } from '@/lib/concessions'

export type AdminFee = FeeForConcession & AppliedConcession & {
  due_date: string
  paid_at: string | null
  payment_method: string | null
  approval_note: string | null
  payment_request_status: string | null
  payment_requested_at: string | null
  payment_request_note: string | null
  notes: string | null
  students: { name: string | null; student_code: string | null; batch_id: string | null; batches: { name: string } | null } | null
}

const PAGE = 1000 // PostgREST returns at most 1000 rows per request

export async function loadAdminFees(): Promise<AdminFee[]> {
  const supabase = createClient()

  async function allFees() {
    const rows: unknown[] = []
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await supabase
        .from('fee_installments')
        .select('*, students(name, student_code, batch_id, batches(name))')
        .order('due_date', { ascending: false })
        .order('id')
        .range(from, from + PAGE - 1)
      if (error) throw new Error(error.message)
      rows.push(...(data ?? []))
      if ((data ?? []).length < PAGE) return rows
    }
  }

  const [fees, concessions] = await Promise.all([
    allFees(),
    fetch('/api/admin/fees/concessions').then(async r => {
      const json = await r.json()
      if (!r.ok) throw new Error(json.error ?? 'Could not load concessions.')
      return json.data as Concession[]
    }),
  ])
  return applyConcessions(fees as AdminFee[], concessions)
}

/** Unpaid and past its due date, whether or not the nightly sync has relabelled it. */
export function isOverdue(fee: { status: string; due_date: string }, today: string) {
  return fee.status === 'overdue' || (fee.status === 'pending' && fee.due_date < today)
}
