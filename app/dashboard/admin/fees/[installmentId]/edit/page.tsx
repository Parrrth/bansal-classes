// app/dashboard/admin/fees/[installmentId]/edit/page.tsx
// @ts-nocheck
'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import type { FeeInstallment, Student } from '@/lib/types'

const supabase = createClient()

export default function EditInstallmentPage() {
  const params = useParams()
  const router = useRouter()
  const id = params?.installmentId as string

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [notFound, setNotFound] = useState(false)

  const [label, setLabel] = useState('')
  const [installmentNo, setInstallmentNo] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [amount, setAmount] = useState('')
  const [status, setStatus] = useState('UNPAID')
  const [paidAt, setPaidAt] = useState('')
  const [studentName, setStudentName] = useState('')

  useEffect(() => {
    if (!id) return

    const load = async () => {
      setLoading(true)
      const { data, error } = await supabase
        .from('feeinstallments')
        .select('*, students(id, name, studentcode)')
        .eq('id', id)
        .single()

      if (error || !data) {
        setNotFound(true)
        setLoading(false)
        return
      }

      const item = data as FeeInstallment & { students: Student | null }
      setLabel(item.label ?? '')
      setInstallmentNo(String(item.installmentno ?? ''))
      setDueDate(item.duedate ? item.duedate.split('T')[0] : '')
      setAmount(String(item.amount ?? ''))
      setStatus(item.status ?? 'UNPAID')
      setPaidAt(item.paidat ? item.paidat.split('T')[0] : '')
      setStudentName(item.students?.name ?? 'Unknown Student')
      setLoading(false)
    }

    load()
  }, [id])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!label.trim()) return setMessage('Label is required.')
    if (!dueDate.trim()) return setMessage('Due date is required.')
    if (!amount.trim()) return setMessage('Amount is required.')

    try {
      setSaving(true)
      setMessage('')

      const cleanStatus = status.toUpperCase()
      const { error } = await supabase
        .from('feeinstallments')
        .update({
          label: label.trim(),
          installmentno: Number(installmentNo) || null,
          duedate: dueDate,
          amount: Number(amount),
          status: cleanStatus,
          paidat:
            cleanStatus === 'PAID'
              ? paidAt
                ? new Date(paidAt).toISOString()
                : new Date().toISOString()
              : null,
          updatedat: new Date().toISOString(),
        })
        .eq('id', id)

      if (error) return setMessage(`Failed to save: ${error.message}`)

      setMessage('✓ Saved! Redirecting…')
      setTimeout(() => router.push('/dashboard/admin/fees'), 1200)
    } catch {
      setMessage('Unexpected error while saving.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-gray-400 text-sm">Loading installment…</p>
      </div>
    )
  }

  if (notFound) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4">
        <p className="text-gray-500 dark:text-gray-400 text-sm">Installment not found.</p>
        <Link href="/dashboard/admin/fees" className="text-sm text-indigo-600 hover:underline">
          ← Back to Fees
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-xl">
      <Link
        href="/dashboard/admin/fees"
        className="inline-flex items-center gap-1 text-sm text-gray-500 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors mb-6"
      >
        ← Back to Fee Management
      </Link>

      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-6 shadow-sm">
        <div className="mb-6">
          <h1 className="text-xl font-bold text-gray-900 dark:text-gray-100">Edit Installment</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            For:{' '}
            <span className="font-medium text-gray-700 dark:text-gray-300">
              {studentName}
            </span>
          </p>
        </div>

        {message && (
          <div
            className={`rounded-lg px-4 py-3 text-sm font-medium border mb-5 ${
              message.startsWith('✓')
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-900/20 dark:border-emerald-800 dark:text-emerald-400'
                : 'bg-red-50 border-red-200 text-red-700 dark:bg-red-900/20 dark:border-red-800 dark:text-red-400'
            }`}
          >
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-1">
              Label *
            </label>
            <input
              type="text"
              value={label}
              onChange={e => setLabel(e.target.value)}
              required
              placeholder="e.g. Term 1 Fee"
              className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-1">
                Installment No
              </label>
              <input
                type="number"
                min="1"
                value={installmentNo}
                onChange={e => setInstallmentNo(e.target.value)}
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
                required
                className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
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

          {status === 'PAID' && (
            <div>
              <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-1">
                Paid On
              </label>
              <input
                type="date"
                value={paidAt}
                onChange={e => setPaidAt(e.target.value)}
                className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-2.5 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white transition-colors"
            >
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
            <Link
              href="/dashboard/admin/fees"
              className="px-4 py-2.5 text-sm font-medium rounded-lg border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 text-center transition-colors"
            >
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </div>
  )
}