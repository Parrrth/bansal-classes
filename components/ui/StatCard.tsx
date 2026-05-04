// components/ui/StatCard.tsx
'use client'

interface Props {
  label: string
  value: string | number
  sub?: string
  accent?: 'green' | 'red' | 'amber' | 'blue' | 'default'
}

const accentMap = {
  green: 'text-emerald-600 dark:text-emerald-400',
  red: 'text-red-600 dark:text-red-400',
  amber: 'text-amber-600 dark:text-amber-400',
  blue: 'text-blue-600 dark:text-blue-400',
  default: 'text-gray-900 dark:text-gray-100',
}

export function StatCard({ label, value, sub, accent = 'default' }: Props) {
  return (
    <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-4 flex flex-col gap-1 shadow-sm">
      <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-widest">
        {label}
      </p>
      <p className={`text-2xl font-bold tabular-nums ${accentMap[accent]}`}>{value}</p>
      {sub && <p className="text-xs text-gray-400 dark:text-gray-500">{sub}</p>}
    </div>
  )
}