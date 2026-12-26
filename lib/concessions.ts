// lib/concessions.ts
// Works out how much of each installment is covered by a student's concessions.
// Pure functions, safe to import on both client and server.
//
// Rules:
//  - percentage: taken off every matching installment.
//  - fixed: taken off ONCE in total, starting from the earliest open installment.
//  - applies_to is 'all' or an installment label (case-insensitive).
//  - paid installments keep the concession recorded when they were paid
//    (fee_installments.concession_breakdown), so later edits never rewrite history.
//  - waived installments use up no concession.

export type Concession = {
  id: string
  student_id: string
  label: string
  concession_type: 'fixed' | 'percentage'
  amount: number | null
  percentage: number | null
  applies_to: string
  is_active: boolean
  created_at: string
}

export type ConcessionBreakdown = Record<string, number>

export type FeeForConcession = {
  id: string
  student_id: string
  installment_no: number
  label: string | null
  amount: number | string
  status: string
  concession_breakdown?: ConcessionBreakdown | null
}

export type AppliedConcession = { discount: number; net: number; breakdown: ConcessionBreakdown }

const round2 = (n: number) => Math.round(n * 100) / 100
const sum = (b: ConcessionBreakdown) => round2(Object.values(b).reduce((s, n) => s + Number(n), 0))

function matches(concession: Concession, label: string | null) {
  const target = (concession.applies_to || 'all').trim().toLowerCase()
  return target === 'all' || target === (label ?? '').trim().toLowerCase()
}

export function applyConcessions<T extends FeeForConcession>(
  fees: T[],
  concessions: Concession[],
): (T & AppliedConcession)[] {
  const breakdowns = new Map<string, ConcessionBreakdown>()
  fees.forEach(f => breakdowns.set(f.id, f.status === 'paid' ? { ...(f.concession_breakdown ?? {}) } : {}))

  const byStudent = new Map<string, T[]>()
  fees.forEach(f => byStudent.set(f.student_id, [...(byStudent.get(f.student_id) ?? []), f]))

  const active = concessions
    .filter(c => c.is_active)
    .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id))

  for (const c of active) {
    const own  = byStudent.get(c.student_id) ?? []
    const open = own
      .filter(f => f.status !== 'paid' && f.status !== 'waived' && matches(c, f.label))
      .sort((a, b) => a.installment_no - b.installment_no || a.id.localeCompare(b.id))

    // A fixed concession already used on paid installments is not granted again
    let fixedLeft = Number(c.amount ?? 0) -
      own.filter(f => f.status === 'paid').reduce((s, f) => s + Number(breakdowns.get(f.id)![c.id] ?? 0), 0)

    for (const f of open) {
      const breakdown = breakdowns.get(f.id)!
      const remaining = Number(f.amount) - sum(breakdown)
      const wanted = c.concession_type === 'percentage'
        ? Number(f.amount) * Number(c.percentage ?? 0) / 100
        : fixedLeft
      const discount = round2(Math.min(remaining, wanted))
      if (discount <= 0) continue
      breakdown[c.id] = discount
      fixedLeft -= discount
    }
  }

  return fees.map(f => {
    const breakdown = breakdowns.get(f.id)!
    const discount  = sum(breakdown)
    return { ...f, breakdown, discount, net: round2(Number(f.amount) - discount) }
  })
}
