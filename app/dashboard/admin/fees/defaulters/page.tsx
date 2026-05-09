// app/dashboard/admin/fees/defaulters/page.tsx
'use client'

import { useEffect, useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'

const supabase = createClient()

type DefaulterStudent = {
  student_id: string
  student_name: string
  student_code: string | null
  batch_name: string | null
  batch_id: string | null
  overdue_count: number
  overdue_amount: number
  oldest_due_date: string
  installments: { id: string; installment_no: number; label: string | null; due_date: string; amount: number }[]
}

export default function DefaultersPage() {
  const [defaulters, setDefaulters]   = useState<DefaulterStudent[]>([])
  const [loading, setLoading]         = useState(true)
  const [filterBatch, setFilterBatch] = useState('all')
  const [batches, setBatches]         = useState<{ id: string; name: string }[]>([])
  const [expandedId, setExpandedId]   = useState<string | null>(null)
  const today = new Date().toISOString().split('T')[0]

  useEffect(() => {
    async function load() {
      const [{ data: batchData }, { data: feeData }] = await Promise.all([
        supabase.from('batches').select('id, name').order('name'),
        supabase
          .from('fee_installments')
          .select(`id, student_id, installment_no, label, due_date, amount,
            students(name, student_code, batch_id, batches(name))`)
          .eq('status', 'pending')
          .lt('due_date', new Date().toISOString().split('T')[0])
          .order('due_date', { ascending: true }),
      ])

      setBatches(batchData ?? [])

      // Group by student
      const map: Record<string, DefaulterStudent> = {}
      ;(feeData ?? []).forEach((f: any) => {
        const sid = f.student_id
        if (!map[sid]) {
          map[sid] = {
            student_id:     sid,
            student_name:   f.students?.name ?? '—',
            student_code:   f.students?.student_code ?? null,
            batch_name:     f.students?.batches?.name ?? null,
            batch_id:       f.students?.batch_id ?? null,
            overdue_count:  0,
            overdue_amount: 0,
            oldest_due_date: f.due_date,
            installments:   [],
          }
        }
        map[sid].overdue_count++
        map[sid].overdue_amount += Number(f.amount)
        if (f.due_date < map[sid].oldest_due_date) map[sid].oldest_due_date = f.due_date
        map[sid].installments.push({
          id: f.id, installment_no: f.installment_no,
          label: f.label, due_date: f.due_date, amount: Number(f.amount),
        })
      })

      setDefaulters(Object.values(map).sort((a, b) => b.overdue_amount - a.overdue_amount))
      setLoading(false)
    }
    load()
  }, [])

  const filtered = useMemo(() => {
    if (filterBatch === 'all') return defaulters
    return defaulters.filter(d => d.batch_id === filterBatch)
  }, [defaulters, filterBatch])

  const totalOverdueAmount = filtered.reduce((s, d) => s + d.overdue_amount, 0)

  function daysOverdue(date: string) {
    return Math.floor((new Date(today).getTime() - new Date(date).getTime()) / 86400000)
  }

  function exportCSV() {
    const rows = [
      ['Student', 'Code', 'Batch', 'Overdue #', 'Overdue Amount (₹)', 'Oldest Due Date', 'Days Overdue'].join(','),
      ...filtered.map(d => [
        `"${d.student_name}"`,
        d.student_code ?? '',
        `"${d.batch_name ?? ''}"`,
        d.overdue_count,
        d.overdue_amount,
        d.oldest_due_date,
        daysOverdue(d.oldest_due_date),
      ].join(','))
    ].join('\n')
    const blob = new Blob([rows], { type: 'text/csv;charset=utf-8;' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `defaulters_${today}.csv`
    a.click()
  }

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse p-4">
        <div className="h-7 bg-gray-200 rounded w-48" />
        {[...Array(5)].map((_, i) => <div key={i} className="h-16 bg-gray-200 rounded-xl" />)}
      </div>
    )
  }

  return (
    <div className="space-y-5 max-w-full">

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Link href="/dashboard/admin/fees" className="text-sm text-gray-400 hover:text-gray-600">← Fees</Link>
            <span className="text-gray-300">/</span>
            <h1 className="text-xl font-bold text-gray-900">🚨 Defaulters Report</h1>
          </div>
          <p className="text-sm text-gray-500 mt-0.5">Students with overdue fee installments</p>
        </div>
        <div className="flex gap-2">
          <select
            value={filterBatch}
            onChange={e => setFilterBatch(e.target.value)}
            className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-400">
            <option value="all">All Batches</option>
            {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <button
            onClick={exportCSV}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-gray-300 bg-white text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition">
            ⬇ Export CSV
          </button>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="bg-red-50 border border-red-200 rounded-xl p-4">
          <p className="text-2xl font-bold text-red-700 tabular-nums">{filtered.length}</p>
          <p className="text-xs text-gray-500 mt-0.5">Defaulting Students</p>
        </div>
        <div className="bg-red-50 border border-red-200 rounded-xl p-4">
          <p className="text-2xl font-bold text-red-700 tabular-nums">{filtered.reduce((s, d) => s + d.overdue_count, 0)}</p>
          <p className="text-xs text-gray-500 mt-0.5">Overdue Installments</p>
        </div>
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 col-span-2 sm:col-span-1">
          <p className="text-2xl font-bold text-red-700 tabular-nums">₹{totalOverdueAmount.toLocaleString('en-IN')}</p>
          <p className="text-xs text-gray-500 mt-0.5">Total Overdue Amount</p>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl px-6 py-16 text-center">
          <p className="text-3xl mb-2">🎉</p>
          <p className="text-sm font-medium text-gray-600">No defaulters{filterBatch !== 'all' ? ' in this batch' : ''}!</p>
          <p className="text-xs text-gray-400 mt-1">All fee installments are up to date.</p>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-left">
                <th className="px-4 py-3 font-semibold text-gray-700">Student</th>
                <th className="px-4 py-3 font-semibold text-gray-700 text-center">Overdue #</th>
                <th className="px-4 py-3 font-semibold text-gray-700 text-right">Overdue Amount</th>
                <th className="px-4 py-3 font-semibold text-gray-700">Oldest Due</th>
                <th className="px-4 py-3 font-semibold text-gray-700 text-center">Days</th>
                <th className="px-4 py-3 font-semibold text-gray-700"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map(d => (
                <>
                  <tr key={d.student_id}
                    className={`hover:bg-red-50/30 transition cursor-pointer ${
                      expandedId === d.student_id ? 'bg-red-50/40' : ''
                    }`}
                    onClick={() => setExpandedId(expandedId === d.student_id ? null : d.student_id)}>
                    <td className="px-4 py-3">
                      <div className="font-medium text-gray-900">{d.student_name}</div>
                      <div className="text-xs text-gray-400">
                        {d.batch_name ?? 'No batch'}{d.student_code ? ` · ${d.student_code}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="text-xs font-bold text-red-600 bg-red-100 border border-red-200 px-2 py-1 rounded-full">
                        {d.overdue_count}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-red-700 tabular-nums">
                      ₹{d.overdue_amount.toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3 text-gray-500 text-xs">
                      {new Date(d.oldest_due_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`text-xs font-semibold px-2 py-1 rounded-full ${
                        daysOverdue(d.oldest_due_date) > 60
                          ? 'bg-red-600 text-white'
                          : daysOverdue(d.oldest_due_date) > 30
                            ? 'bg-orange-500 text-white'
                            : 'bg-amber-100 text-amber-700'
                      }`}>
                        {daysOverdue(d.oldest_due_date)}d
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="text-xs text-gray-400">
                        {expandedId === d.student_id ? '▲' : '▼'}
                      </span>
                    </td>
                  </tr>
                  {expandedId === d.student_id && (
                    <tr>
                      <td colSpan={6} className="bg-red-50/60 px-6 py-3">
                        <div className="space-y-1.5">
                          <p className="text-xs font-semibold text-gray-600 mb-2">Overdue installments:</p>
                          {d.installments.map(ins => (
                            <div key={ins.id} className="flex items-center justify-between bg-white border border-red-100 rounded-lg px-3 py-2">
                              <div>
                                <span className="text-xs font-medium text-gray-800">
                                  #{ins.installment_no}{ins.label ? ` — ${ins.label}` : ''}
                                </span>
                                <span className="ml-3 text-xs text-gray-400">
                                  Due: {new Date(ins.due_date).toLocaleDateString('en-IN')}
                                </span>
                              </div>
                              <span className="text-xs font-bold text-red-600 tabular-nums">
                                ₹{ins.amount.toLocaleString('en-IN')}
                              </span>
                            </div>
                          ))}
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
