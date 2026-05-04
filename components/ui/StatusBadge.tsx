// components/ui/StatusBadge.tsx
'use client'

import type { FeeStatus } from '@/lib/types'

interface Props {
  status: FeeStatus | null
  dueDate?: string | null
  size?: 'sm' | 'md'
}

export function StatusBadge({ status, dueDate, size = 'md' }: Props) {
  const isOverdue =
    status !== 'PAID' &&
    dueDate &&
    new Date(dueDate) < new Date()

  const base =
    size === 'sm'
      ? 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold tracking-wide'
      : 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold tracking-wide'

  if (isOverdue) {
    return (
      <span className={`${base} bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400`}>
        <span className="w-1.5 h-1.5 rounded-full bg-red-500 inline-block" />
        OVERDUE
      </span>
    )
  }

  if (status === 'PAID') {
    return (
      <span className={`${base} bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400`}>
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
        PAID
      </span>
    )
  }

  return (
    <span className={`${base} bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400`}>
      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 inline-block" />
      UNPAID
    </span>
  )
}