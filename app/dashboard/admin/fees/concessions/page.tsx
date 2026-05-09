// app/dashboard/admin/fees/concessions/page.tsx
'use client'

import { useEffect, useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'

const supabase = createClient()

type WaivedRecord = {
  student_name: string
  student_code: string | null
  batch_name: string | null
  batch_id: string | null
  installment_no: number
  label: string | null
  amount: number
  paid_at: string | null
  approval_note: string | null
}

type BatchSummary = {
  batch_id: string | null
  batch_name: string
  count: number
  total: number
  students: Set<string>
}

export default function ConcessionsPage() {
  const [records, setRecords]   = useState<WaivedRecord[]>([])
  const [loading, setLoading]   = useState(true)
  const [filterBatch, setFilterBatch] = useState('all')
  const [batches, setBatches]   = useState<{ id: string; name: string }[]>([])
  const today = new Date().toISOString().split('T')[0]

  useEffect(() => {
    async function load() {
      const [{ data: batchData }, { data: waivedData }] = await Promise.all([
        supabase.from('batches').select('id, name').order('name'),
        supabase
          .from('fee_installments')
          .select(`id, installment_no, label, amount, paid_at, approval_note,
            students(name, student_code, batch_id, batches(name))`)
          .eq('status', 'waived')
          .order('paid_at', { ascending: false }),
      ])
      setBatches(batchData ?? [])
      setRecords(
        (waivedData ?? []).map((f: any) => ({
          student_name:   f.students?.name ?? '—',
          student_code:   f.students?.student_code ?? null,
          batch_name:     f.students?.batches?.name ?? null,
          batch_id:       f.students?.batch_id ?? null,
          installment_no: f.installment_no,
          label:          f.label,
          amount:         Number(f.amount),
          paid_at:        f.paid_at,
          approval_note:  f.approval_note,
        }))
      )
      setLoading(false)
    }
    load()
  }, [])

  const filtered = useMemo(() => {
    if (filterBatch === 'all') return records
    return records.filter(r => r.batch_id === filterBatch)
  }, [records, filterBatch])

  // Per-batch summary
  const batchSummaries = useMemo(() => {
    const map: Record<string, BatchSummary> = {}
    records.forEach(r => {
      const key = r.batch_id ?? '__none__'
      if (!map[key]) map[key] = { batch_id: r.batch_id, batch_name: r.batch_name ?? 'No Batch', count: 0, total: 0, students: new Set() }
      map[key].count++
      map[key].total += r.amount
      map[key].students.add(r.student_name)
    })
    return Object.values(map).sort((a, b) => b.total - a.total)
  }, [records])

  const grandTotal = filtered.reduce((s, r) => s + r.amount, 0)
  const totalStudents = new Set(filtered.map(r => r.student_name)).size

  function exportCSV() {
    const rows = [
      ['Student', 'Code', 'Batch', 'Installment #', 'Label', 'Waived On', 'Amount (₹)', 'Reason'].join(','),
      ...filtered.map(r => [
        `"${r.student_name}"`,
        r.student_code ?? '',
        `"${r.batch_name ?? ''}"`,
        r.installment_no,
        `"${r.label ?? ''}"`,
        r.paid_at ? new Date(r.paid_at).toLocaleDateString('en-IN') : '',
        r.amount,
        `"${r.approval_note ?? ''}"`,
      ].join(','))
    ].join('\n')
    const blob = new Blob([rows], { type: 'text/csv;charset=utf-8;' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `concessions_report_${today}.csv`
    a.click()
  }

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse p-4">
        <div className="h-7 bg-gray-200 rounded w-48" />
        {[...Array(4)].map((_, i) => <div key={i} className="h-16 bg-gray-200 rounded-xl" />)}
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
            <h1 className="text-xl font-bold text-gray-900">Concession / Waiver Report</h1>
          </div>
          <p className="text-sm text-gray-500 mt-0.5">All fee installments waived or exempted by the institute</p>
        </div>
        <div className="flex gap-2">
          <select
            value={filterBatch}
            onChange={e => setFilterBatch(e.target.value)}
            className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-400">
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

      {/* Summary stat cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
          <p className="text-2xl font-bold text-gray-700 tabular-nums">{filtered.length}</p>
          <p className="text-xs text-gray-500 mt-0.5">Total Concessions</p>
        </div>
        <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
          <p className="text-2xl font-bold text-gray-700 tabular-nums">{totalStudents}</p>
          <p className="text-xs text-gray-500 mt-0.5">Students Benefited</p>
        </div>
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 col-span-2 sm:col-span-1">
          <p className="text-2xl font-bold text-rose-700 tabular-nums">₹{grandTotal.toLocaleString('en-IN')}</p>
          <p className="text-xs text-gray-500 mt-0.5">Total Amount Waived</p>
        </div>
      </div>

      {/* Batch summary chips */}
      {batchSummaries.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">By Batch</p>
          <div className="flex flex-wrap gap-2">
            {batchSummaries.map(b => (
              <button
                key={b.batch_name}
                onClick={() => {
                  const found = batches.find(bt => bt.name === b.batch_name)
                  setFilterBatch(found ? found.id : 'all')
                }}
                className={`text-xs px-3 py-2 rounded-xl border font-medium transition ${
                  filterBatch === (batches.find(bt => bt.name === b.batch_name)?.id ?? 'all')
                    ? 'bg-gray-800 text-white border-gray-800'
                    : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                }`}>
                <span className="font-semibold">{b.batch_name}</span>
                <span className="ml-2 opacity-70">{b.count} waived · ₹{b.total.toLocaleString('en-IN')}</span>
                <span className="ml-2 opacity-50">{b.students.size} student{b.students.size !== 1 ? 's' : ''}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Records table */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl px-6 py-16 text-center">
          <p className="text-3xl mb-2">🎗</p>
          <p className="text-sm font-medium text-gray-600">No waivers recorded{filterBatch !== 'all' ? ' for this batch' : ''}.</p>
          <p className="text-xs text-gray-400 mt-1">Waive fee installments from the main Fees page.</p>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-left">
                <th className="px-4 py-3 font-semibold text-gray-700">Student</th>
                <th className="px-4 py-3 font-semibold text-gray-700">Installment</th>
                <th className="px-4 py-3 font-semibold text-gray-700">Waived On</th>
                <th className="px-4 py-3 font-semibold text-gray-700 text-right">Amount</th>
                <th className="px-4 py-3 font-semibold text-gray-700">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((r, i) => (
                <tr key={i} className="hover:bg-gray-50 transition">
                  <td className="px-4 py-3">
                    <div className="font-medium text-gray-900">{r.student_name}</div>
                    <div className="text-xs text-gray-400">
                      {r.batch_name ?? 'No batch'}{r.student_code ? ` · ${r.student_code}` : ''}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-700">
                    #{r.installment_no}{r.label ? ` — ${r.label}` : ''}
                  </td>
                  <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                    {r.paid_at
                      ? new Date(r.paid_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
                      : '—'}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-gray-700 tabular-nums">
                    ₹{r.amount.toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-3 text-gray-500 text-xs max-w-[200px]">
                    {r.approval_note ?? <span className="text-gray-300">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-gray-50 border-t-2 border-gray-200">
                <td colSpan={3} className="px-4 py-3 text-sm font-semibold text-gray-700">Total</td>
                <td className="px-4 py-3 text-right text-sm font-bold text-rose-700 tabular-nums">
                  ₹{grandTotal.toLocaleString('en-IN')}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  )
}
