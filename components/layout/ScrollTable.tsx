// components/layout/ScrollTable.tsx
// Shared wrapper for any data table that must scroll horizontally on mobile.
// Usage:
//   import ScrollTable from '@/components/layout/ScrollTable'
//   <ScrollTable minWidth="min-w-[700px]">
//     <table>...</table>
//   </ScrollTable>
//
// Apply around ALL tables in:
//   - app/dashboard/admin/fees/page.tsx
//   - app/dashboard/admin/attendance/*
//   - app/dashboard/admin/exams/*
//   - app/dashboard/student/fees/*
import { ReactNode } from 'react'

interface ScrollTableProps {
  children: ReactNode
  /** Tailwind min-width class applied to the inner div, default 'min-w-[640px]' */
  minWidth?: string
  className?: string
}

export default function ScrollTable({
  children,
  minWidth = 'min-w-[640px]',
  className = '',
}: ScrollTableProps) {
  return (
    <div className={`w-full overflow-x-auto -mx-0 rounded-xl ${className}`}>
      <div className={minWidth}>
        {children}
      </div>
    </div>
  )
}
