// app/dashboard/admin/fees/page.tsx
// @ts-nocheck
'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import type { FeeInstallment, Student } from '@/lib/types'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { StatCard } from '@/components/ui/StatCard'
import { ConfirmModal } from '@/components/ui/ConfirmModal'

const supabase = createClient()

// helpers
const fmt = (n: number | null) => (n != null ? `₹${n.toLocaleString('en-IN')}` : '—')
const fmtDate = (d: string | null) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'
const isOverdue = (item: FeeInstallment) =>
  item.status !== 'PAID' && item.duedate && new Date(item.duedate) < new Date()

export default function AdminFeesPage() {
  const [students, setStudents] = useState<Student[]>([])
  const [installments, setInstallments] = useState<FeeInstallment[]>([])
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [togglingId, setTogglingId] = useState('')
  const [deletingId, setDeletingId] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<FeeInstallment | null>(null)

  // add form
  const [studentId, setStudentId] = useState('')
  const [installmentNo, setInstallmentNo] = useState('')
  const [label, setLabel] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [amount, setAmount] = useState('')
  const [status, setStatus] = useState('UNPAID')
  const [showForm, setShowForm] = useState(false)

  // filters
  const [filterStudentId, setFilterStudentId] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [search, setSearch] = useState('')

  const studentMap = useMemo(() => {
    const map: Record<string, Student> = {}
    students.forEach(s => {
      map[s.id] = s
    })
    return map
  }, [students])

  // load
  const loadData = async () => {
    try {
      setLoading(true)
      setMessage('')

      const [sRes, fRes] = await Promise.all([
        supabase.from('students').select('id, name, studentcode, batchid').order('name'),
        supabase
          .from('feeinstallments')
          .select('id, studentid, installmentno, label, duedate, amount, status, paidat, createdat, updatedat')
          .order('duedate', { ascending: false }),
      ])

      if (sRes.error) {
        setMessage(`Failed to load students: ${sRes.error.message}`)
        return
      }
      if (fRes.error) {
        setMessage(`Failed to load fees: ${fRes.error.message}`)
        return
      }

      setStudents((sRes.data ?? []) as Student[])
      setInstallments((fRes.data ?? []) as FeeInstallment[])
      if (!studentId && sRes.data?.length) setStudentId(sRes.data[0].id)
    } catch {
      setMessage('Unexpected error while loading data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  // add installment
  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    const cId = studentId.trim()
    const cNo = installmentNo.trim()
    const cLabel = label.trim()
    const cDate = dueDate.trim()
    const cAmount = amount.trim()
    const cStatus = (status || 'UNPAID').toUpperCase()

    if (!cId) return setMessage('Please select a student.')
    if (!cNo) return setMessage('Please enter installment number.')
    if (!cLabel) return setMessage('Please enter a label (e.g. Term 1).')
    if (!cDate) return setMessage('Please select a due date.')
    if (!cAmount) return setMessage('Please enter amount.')

    try {
      setSaving(true)
      setMessage('')

      const { error } = await supabase.from('feeinstallments').insert({
        studentid: cId,
        installmentno: Number(cNo),
        label: cLabel,
        duedate: cDate,
        amount: Number(cAmount),
        status: cStatus,
        paidat: cStatus === 'PAID' ? new Date().toISOString() : null,
      })

      if (error) return setMessage(`Failed to add: ${error.message}`)

      setInstallmentNo('')
      setLabel('')
      setDueDate('')
      setAmount('')
      setStatus('UNPAID')
      setShowForm(false)
      await loadData()
      setMessage('✓ Installment added successfully.')
    } catch {
      setMessage('Unexpected error while adding installment.')
    } finally {
      setSaving(false)
    }
  }

  // toggle status
  const handleToggle = async (item: FeeInstallment) => {
    const next = item.status?.toUpperCase() === 'PAID' ? 'UNPAID' : 'PAID'
    try {
      setTogglingId(item.id)
      setMessage('')
      const { error } = await supabase
        .from('feeinstallments')
        .update({
          status: next,
          paidat: next === 'PAID' ? new Date().toISOString() : null,
        })
        .eq('id', item.id)
      if (error) return setMessage(`Failed to update: ${error.message}`)
      await loadData()
      setMessage(`✓ Marked as ${next}.`)
    } catch {
      setMessage('Unexpected error while updating status.')
    } finally {
      setTogglingId('')
    }
  }

  // delete
  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      setDeletingId(deleteTarget.id)
      setMessage('')
      const { error } = await supabase.from('feeinstallments').delete().eq('id', deleteTarget.id)
      if (error) return setMessage(`Failed to delete: ${error.message}`)
      await loadData()
      setMessage('✓ Installment deleted.')
    } catch {
      setMessage('Unexpected error while deleting.')
    } finally {
      setDeletingId('')
      setDeleteTarget(null)
    }
  }

  // export CSV
  const handleExportCSV = () => {
    const rows = filtered.map(item => {
      const s = studentMap[item.studentid]
      return [
        s?.name ?? 'Unknown',
        s?.studentcode ?? '',
        item.label ?? '',
        item.installmentno ?? '',
        item.duedate ?? '',
        item.amount ?? '',
        item.status ?? '',
        item.paidat ?? '',
      ]
        .map(v => `"${v}"`)
        .join(',')
    })
    const csv = ['Name,Code,Label,No,Due Date,Amount,Status,Paid At', ...rows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'fees.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  // filtered
  const filtered = useMemo(
    () =>
      installments.filter(item => {
        const matchStudent = !filterStudentId || item.studentid === filterStudentId
        const matchStatus =
          !filterStatus ||
          (item.status ?? '').toUpperCase() === filterStatus.toUpperCase()
        const s = studentMap[item.studentid]
        const matchSearch =
          !search ||
          [s?.name, s?.studentcode, item.label].some(v =>
            v?.toLowerCase().includes(search.toLowerCase()),
          )
        return matchStudent && matchStatus && matchSearch
      }),
    [installments, filterStudentId, filterStatus, search, studentMap],
  )

  // stats
  const stats = useMemo(() => {
    const paid = filtered.filter(i => i.status === 'PAID')
    const unpaid = filtered.filter(i => i.status !== 'PAID')
    const overdue = filtered.filter(isOverdue)
    const collected = paid.reduce((sum, i) => sum + (i.amount ?? 0), 0)
    const pending = unpaid.reduce((sum, i) => sum + (i.amount ?? 0), 0)
    return {
      total: filtered.length,
      paidCount: paid.length,
      unpaidCount: unpaid.length,
      overdueCount: overdue.length,
      collected,
      pending,
    }
  }, [filtered])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-gray-100">Fee Management</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {filtered.length} record{filtered.length !== 1 ? 's' : ''} shown
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
          >
            ↓ Export CSV
          </button>
          <button
            onClick={() => setShowForm(v => !v)}
            className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-colors"
          >
            {showForm ? '✕ Cancel' : '+ Add Installment'}
          </button>
        </div>
      </div>

      {/* Message */}
      {message && (
        <div
          className={`rounded-lg px-4 py-3 text-sm font-medium border ${
            message.startsWith('✓')
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-900/20 dark:border-emerald-800 dark:text-emerald-400'
              : 'bg-red-50 border-red-200 text-red-700 dark:bg-red-900/20 dark:border-red-800 dark:text-red-400'
          }`}
        >
          {message}
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard label="Total Records" value={stats.total} />
        <StatCard
          label="Amount Collected"
          value={fmt(stats.collected)}
          accent="green"
          sub={`${stats.paidCount} paid`}
        />
        <StatCard
          label="Amount Pending"
          value={fmt(stats.pending)}
          accent="amber"
          sub={`${stats.unpaidCount} unpaid`}
        />
        <StatCard label="Overdue" value={stats.overdueCount} accent="red" sub="past due date" />
      </div>

      {/* Add form */}
      {showForm && (
        <form
          onSubmit={handleAdd}
          className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-5 shadow-sm"
        >
          <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-4">
            Add New Installment
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-1">
                Student *
              </label>
              <select
                value={studentId}
                onChange={e => setStudentId(e.target.value)}
                required
                className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
              >
                <option value="">Select student…</option>
                {students.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.name} {s.studentcode ? `(${s.studentcode})` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-1">
                Label *
              </label>
              <input
                type="text"
                value={label}
                onChange={e => setLabel(e.target.value)}
                placeholder="e.g. Term 1 Fee"
                required
                className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-1">
                Installment No *
              </label>
              <input
                type="number"
                min="1"
                value={installmentNo}
                onChange={e => setInstallmentNo(e.target.value)}
                placeholder="1"
                required
                className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-1">
                Due Date *
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={e => setDueDate(e.target.value)}
                required
                className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-1">
                Amount (₹) *
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={amount}
                onChange={e => setAmount(e.target.value)}
                placeholder="5000"
                required
                className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-1">
                Status
              </label>
              <select
                value={status}
                onChange={e => setStatus(e.target.value)}
                className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
              >
                <option value="UNPAID">UNPAID</option>
                <option value="PAID">PAID</option>
              </select>
            </div>
          </div>
          <div className="mt-4 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white transition-colors"
            >
              {saving ? 'Saving…' : 'Add Installment'}
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-4 shadow-sm flex flex-wrap gap-3 items-end">
        <div className="flex-1 min-w-[180px]">
          <label className="block text-xs font-semibold text-gray-500 uppercase tracking-widest mb-1">
            Search
          </label>
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Name, code or label…"
            className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
          />
        </div>
        <div className="min-w-[200px]">
          <label className="block text-xs font-semibold text-gray-500 uppercase tracking-widest mb-1">
            Student
          </label>
          <select
            value={filterStudentId}
            onChange={e => setFilterStudentId(e.target.value)}
            className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
          >
            <option value="">All Students</option>
            {students.map(s => (
              <option key={s.id} value={s.id}>
                {s.name} {s.studentcode ? `(${s.studentcode})` : ''}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-[140px]">
          <label className="block text-xs font-semibold text-gray-500 uppercase tracking-widest mb-1">
            Status
          </label>
          <select
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value)}
            className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
          >
            <option value="">All</option>
            <option value="PAID">Paid</option>
            <option value="UNPAID">Unpaid</option>
          </select>
        </div>
        {(filterStudentId || filterStatus || search) && (
          <button
            onClick={() => {
              setFilterStudentId('')
              setFilterStatus('')
              setSearch('')
            }}
            className="px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-sm text-gray-400">Loading…</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-gray-400 text-sm">No records found.</p>
            {(filterStudentId || filterStatus || search) && (
              <button
                onClick={() => {
                  setFilterStudentId('')
                  setFilterStatus('')
                  setSearch('')
                }}
                className="mt-2 text-xs text-indigo-600 hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-widest">
                    Student
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-widest">
                    Label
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
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-widest">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700/50">
                {filtered.map(item => {
                  const s = studentMap[item.studentid]
                  const overdue = isOverdue(item)
                  return (
                    <tr
                      key={item.id}
                      className={`transition-colors hover:bg-gray-50 dark:hover:bg-gray-700/30 ${
                        overdue ? 'bg-red-50/40 dark:bg-red-900/10' : ''
                      }`}
                    >
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-900 dark:text-gray-100">
                          {s?.name ?? 'Unknown'}
                        </p>
                        {s?.studentcode && (
                          <p className="text-xs text-gray-400">{s.studentcode}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-gray-700 dark:text-gray-300">
                        <span className="font-medium">{item.label ?? '—'}</span>
                        {item.installmentno && (
                          <span className="ml-1 text-xs text-gray-400">
                            #{item.installmentno}
                          </span>
                        )}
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
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => handleToggle(item)}
                            disabled={togglingId === item.id}
                            title={item.status === 'PAID' ? 'Mark Unpaid' : 'Mark Paid'}
                            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                              item.status === 'PAID'
                                ? 'bg-amber-100 text-amber-700 hover:bg-amber-200 dark:bg-amber-900/30 dark:text-amber-400'
                                : 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400'
                            } disabled:opacity-50`}
                          >
                            {togglingId === item.id
                              ? '…'
                              : item.status === 'PAID'
                              ? 'Unpaid'
                              : 'Paid ✓'}
                          </button>
                          <Link
                            href={`/dashboard/admin/fees/${item.id}/edit`}
                            className="px-2.5 py-1 text-xs font-semibold rounded-md bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600 transition-colors"
                          >
                            Edit
                          </Link>
                          <button
                            onClick={() => setDeleteTarget(item)}
                            disabled={deletingId === item.id}
                            className="px-2.5 py-1 text-xs font-semibold rounded-md bg-red-100 text-red-700 hover:bg-red-200 dark:bg-red-900/30 dark:text-red-400 dark:hover:bg-red-900/50 disabled:opacity-50 transition-colors"
                          >
                            {deletingId === item.id ? '…' : 'Delete'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmModal
        open={!!deleteTarget}
        title="Delete Installment?"
        message={`This will permanently delete "${
          deleteTarget?.label ?? 'this installment'
        }" for the student. This action cannot be undone.`}
        confirmLabel="Delete"
        danger
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}