// app/dashboard/student/fees/page.tsx
// @ts-nocheck
'use client'

import { useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { FeeInstallment } from '@/lib/types'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { StatCard } from '@/components/ui/StatCard'

const supabase = createClient()

const fmt = (n: number | null) => (n != null ? `₹${n.toLocaleString('en-IN')}` : '—')
const fmtDate = (d: string | null) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'
const isOverdue = (item: FeeInstallment) =>
  item.status !== 'PAID' && item.duedate && new Date(item.duedate) < new Date()

export default function StudentFeesPage() {
  const [installments, setInstallments] = useState<FeeInstallment[]>([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true)
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) {
          setMessage('Not logged in.')
          return
        }

        const { data: stuData, error: stuErr } = await supabase
          .from('students')
          .select('id')
          .eq('userid', user.id)
          .single()

        if (stuErr || !stuData) {
          setMessage('Student profile not found.')
          return
        }

        const { data, error } = await supabase
          .from('feeinstallments')
          .select('*')
          .eq('studentid', stuData.id)
          .order('duedate', { ascending: true })

        if (error) {
          setMessage(`Error: ${error.message}`)
          return
        }

        setInstallments((data ?? []) as FeeInstallment[])
      } catch {
        setMessage('Unexpected error loading fees.')
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [])

  const stats = useMemo(() => {
    const paid = installments.filter(i => i.status === 'PAID')
    const unpaid = installments.filter(i => i.status !== 'PAID')
    const overdue = installments.filter(isOverdue)
    return {
      totalDue: installments.reduce((s, i) => s + (i.amount ?? 0), 0),
      paid: paid.reduce((s, i) => s + (i.amount ?? 0), 0),
      pending: unpaid.reduce((s, i) => s + (i.amount ?? 0), 0),
      overdueCount: overdue.length,
    }
  }, [installments])

  const nextDue = useMemo(
    () =>
      installments
        .filter(i => i.status !== 'PAID')
        .sort(
          (a, b) =>
            new Date(a.duedate ?? 0).getTime() -
            new Date(b.duedate ?? 0).getTime(),
        )[0] ?? null,
    [installments],
  )

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-gray-400 text-sm">Loading your fees…</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-gray-900 dark:text-gray-100">My Fees</h1>

      {message && (
        <div className="rounded-lg px-4 py-3 text-sm border bg-red-50 border-red-200 text-red-700 dark:bg-red-900/20 dark:border-red-800 dark:text-red-400">
          {message}
        </div>
      )}

      {nextDue && (
        <div
          className={`rounded-xl px-5 py-4 border flex items-start gap-3 ${
            isOverdue(nextDue)
              ? 'bg-red-50 border-red-200 dark:bg-red-900/20 dark:border-red-800'
              : 'bg-amber-50 border-amber-200 dark:bg-amber-900/20 dark:border-amber-800'
          }`}
        >
          <span className="text-xl mt-0.5">{isOverdue(nextDue) ? '🚨' : '📅'}</span>
          <div>
            <p
              className={`text-sm font-semibold ${
                isOverdue(nextDue)
                  ? 'text-red-700 dark:text-red-400'
                  : 'text-amber-700 dark:text-amber-400'
              }`}
            >
              {isOverdue(nextDue) ? 'Overdue Payment' : 'Next Payment Due'}
            </p>
            <p
              className={`text-sm ${
                isOverdue(nextDue)
                  ? 'text-red-600 dark:text-red-300'
                  : 'text-amber-600 dark:text-amber-300'
              }`}
            >
              <strong>{nextDue.label}</strong> — {fmt(nextDue.amount)} due on{' '}
              {fmtDate(nextDue.duedate)}
            </p>
            <p
              className={`text-xs mt-1 ${
                isOverdue(nextDue) ? 'text-red-500' : 'text-amber-500'
              }`}
            >
              Please contact your institute administrator to clear this payment.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <StatCard label="Total Fees" value={fmt(stats.totalDue)} />
        <StatCard label="Amount Paid" value={fmt(stats.paid)} accent="green" />
        <StatCard
          label="Amount Pending"
          value={fmt(stats.pending)}
          accent={stats.overdueCount > 0 ? 'red' : 'amber'}
          sub={stats.overdueCount > 0 ? `${stats.overdueCount} overdue` : undefined}
        />
      </div>

      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-sm overflow-hidden">
        {installments.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-gray-400 text-sm">No fee records found.</p>
            <p className="text-gray-400 text-xs mt-1">
              Contact your administrator if you believe this is an error.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-widest">
                    #
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-widest">
                    Description
                  </th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-widest">
                    Amount
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-widest">
                    Due Date
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-widest">
                    Status
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-widest">
                    Paid On
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700/50">
                {installments.map(item => {
                  const overdue = isOverdue(item)
                  return (
                    <tr
                      key={item.id}
                      className={`transition-colors ${
                        overdue
                          ? 'bg-red-50/40 dark:bg-red-900/10 hover:bg-red-50 dark:hover:bg-red-900/20'
                          : 'hover:bg-gray-50 dark:hover:bg-gray-700/30'
                      }`}
                    >
                      <td className="px-4 py-3 text-gray-400 dark:text-gray-500 tabular-nums">
                        {item.installmentno ?? '—'}
                      </td>
                      <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">
                        {item.label ?? '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-gray-900 dark:text-gray-100">
                        {fmt(item.amount)}
                      </td>
                      <td className="px-4 py-3 text-gray-600 dark:text-gray-400 whitespace-nowrap">
                        {fmtDate(item.duedate)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={item.status} dueDate={item.duedate} />
                      </td>
                      <td className="px-4 py-3 text-gray-500 dark:text-gray-400 whitespace-nowrap text-xs">
                        {item.paidat ? fmtDate(item.paidat) : '—'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="px-4 py-3 border-t border-gray-100 dark:border-gray-700/50">
          <p className="text-xs text-gray-400 dark:text-gray-500">
            For any discrepancy in fee records, please contact your institute administrator.
          </p>
        </div>
      </div>
    </div>
  )
}