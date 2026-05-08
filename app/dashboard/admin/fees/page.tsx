'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type FeeRecord = {
  id: string
  student_id: string
  student_name: string
  student_code: string | null
  batch_name: string | null
  installment_no: number
  label: string | null
  due_date: string
  amount: number
  status: string
  payment_request_status: string
  payment_requested_at: string | null
  payment_request_note: string | null
  payment_method: string | null
  paid_at: string | null
  approval_note: string | null
}

const STATUS_COLORS: Record<string, string> = {
  paid:    'bg-emerald-50 text-emerald-700 border-emerald-200',
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  overdue: 'bg-red-50 text-red-700 border-red-200',
  waived:  'bg-gray-100 text-gray-600 border-gray-200',
}

const REQ_COLORS: Record<string, string> = {
  REQUESTED: 'bg-blue-50 text-blue-700 border-blue-200',
  APPROVED:  'bg-emerald-50 text-emerald-700 border-emerald-200',
  REJECTED:  'bg-red-50 text-red-700 border-red-200',
  NONE:      'bg-gray-100 text-gray-500 border-gray-200',
}

export default function AdminFeesPage() {
  const [fees, setFees] = useState<FeeRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [filterStatus, setFilterStatus] = useState('all')
  const [filterRequest, setFilterRequest] = useState('all')
  const [filterBatch, setFilterBatch] = useState('all')
  const [batches, setBatches] = useState<{ id: string; name: string }[]>([])
  const [search, setSearch] = useState('')
  const [actionModal, setActionModal] = useState<{ fee: FeeRecord; type: 'approve' | 'reject' | 'mark_paid' } | null>(null)
  const [actionNote, setActionNote] = useState('')
  const [actionMethod, setActionMethod] = useState('cash')
  const [actioning, setActioning] = useState(false)
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null)
  const today = new Date().toISOString().split('T')[0]

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3500)
  }

  const loadFees = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('fee_installments')
      .select(`
        id, student_id, installment_no, label, due_date, amount,
        status, payment_request_status, payment_requested_at,
        payment_request_note, payment_method, paid_at, approval_note,
        students(name, student_code, batches(name))
      `)
      .order('due_date', { ascending: false })

    if (error) { console.error(error); setLoading(false); return }

    const mapped: FeeRecord[] = (data ?? []).map((f: any) => ({
      id: f.id,
      student_id: f.student_id,
      student_name: f.students?.name ?? '—',
      student_code: f.students?.student_code ?? null,
      batch_name: f.students?.batches?.name ?? null,
      installment_no: f.installment_no,
      label: f.label,
      due_date: f.due_date,
      amount: f.amount,
      status: f.status,
      // Normalise to uppercase so REQ_COLORS keys always match
      payment_request_status: (f.payment_request_status ?? 'NONE').toUpperCase(),
      payment_requested_at: f.payment_requested_at,
      payment_request_note: f.payment_request_note,
      payment_method: f.payment_method,
      paid_at: f.paid_at,
      approval_note: f.approval_note,
    }))

    setFees(mapped)

    // Unique batches
    const batchSet = new Map<string, string>()
    mapped.forEach(f => { if (f.batch_name) batchSet.set(f.batch_name, f.batch_name) })
    setBatches([...batchSet.entries()].map(([id, name]) => ({ id, name })))
    setLoading(false)
  }, [])

  useEffect(() => { loadFees() }, [loadFees])

  const filtered = fees.filter(f => {
    const effectiveStatus = f.status === 'pending' && f.due_date < today ? 'overdue' : f.status
    if (filterStatus !== 'all' && effectiveStatus !== filterStatus) return false
    if (filterRequest !== 'all' && f.payment_request_status !== filterRequest) return false
    if (filterBatch !== 'all' && f.batch_name !== filterBatch) return false
    if (search && !f.student_name.toLowerCase().includes(search.toLowerCase()) &&
        !f.student_code?.toLowerCase().includes(search.toLowerCase())) return false
    return true
  })

  const stats = {
    total: fees.reduce((s, f) => s + Number(f.amount), 0),
    collected: fees.filter(f => f.status === 'paid').reduce((s, f) => s + Number(f.amount), 0),
    pending: fees.filter(f => f.status !== 'paid').reduce((s, f) => s + Number(f.amount), 0),
    requests: fees.filter(f => f.payment_request_status === 'REQUESTED').length,
    overdue: fees.filter(f => f.status !== 'paid' && f.due_date < today).length,
  }

  async function handleAction() {
    if (!actionModal) return
    setActioning(true)
    const { fee, type } = actionModal

    try {
      let body: Record<string, unknown> = { id: fee.id }

      if (type === 'approve') {
        body = {
          ...body,
          status: 'paid',
          payment_request_status: 'APPROVED',
          paid_at: new Date().toISOString(),
          payment_method: actionMethod,
          approval_note: actionNote || null,
        }
      } else if (type === 'reject') {
        body = {
          ...body,
          payment_request_status: 'REJECTED',
          approval_note: actionNote || null,
        }
      } else if (type === 'mark_paid') {
        body = {
          ...body,
          status: 'paid',
          paid_at: new Date().toISOString(),
          payment_method: actionMethod,
          approval_note: actionNote || null,
          payment_request_status: 'APPROVED',
        }
      }

      const res = await fetch('/api/admin/update-fee-installment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      const json = await res.json()

      if (!res.ok) {
        showToast(json?.error ?? 'Something went wrong', 'error')
      } else {
        showToast(
          type === 'approve' ? '✅ Payment approved & marked paid'
          : type === 'reject' ? '❌ Payment request rejected'
          : '✅ Marked as paid',
          'success'
        )
        loadFees()
      }
    } catch (err) {
      console.error('[handleAction]', err)
      showToast('Network error. Please try again.', 'error')
    } finally {
      setActioning(false)
      setActionModal(null)
      setActionNote('')
      setActionMethod('cash')
    }
  }

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse p-6">
        <div className="h-7 bg-gray-200 rounded w-48" />
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {[...Array(5)].map((_, i) => <div key={i} className="h-20 bg-gray-200 rounded-xl" />)}
        </div>
        <div className="h-96 bg-gray-200 rounded-xl" />
      </div>
    )
  }

  return (
    <div className="space-y-5 max-w-full">

      {/* Toast */}
      {toast && (
        <div className={`fixed top-5 right-5 z-50 px-5 py-3 rounded-xl shadow-lg text-sm font-medium
          ${toast.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'}`}>
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Fee Management</h1>
          <p className="text-sm text-gray-500 mt-0.5">Track installments, approve payment requests</p>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <StatCard label="Total Fees"     value={`₹${stats.total.toLocaleString('en-IN')}`}     color="text-gray-900" bg="bg-white" />
        <StatCard label="Collected"      value={`₹${stats.collected.toLocaleString('en-IN')}`} color="text-emerald-700" bg="bg-emerald-50" />
        <StatCard label="Pending"        value={`₹${stats.pending.toLocaleString('en-IN')}`}   color="text-amber-700" bg="bg-amber-50" />
        <StatCard label="Overdue"        value={stats.overdue}                                  color="text-red-700" bg="bg-red-50" alert={stats.overdue > 0} />
        <StatCard label="Awaiting Approval" value={stats.requests}                             color="text-blue-700" bg="bg-blue-50" alert={stats.requests > 0} />
      </div>

      {/* Pending Requests Banner */}
      {stats.requests > 0 && (
        <div className="flex items-center gap-3 bg-blue-50 border border-blue-200 rounded-xl px-5 py-3">
          <span className="text-lg">🔔</span>
          <p className="text-sm font-medium text-blue-800">
            {stats.requests} payment request{stats.requests > 1 ? 's' : ''} waiting for your approval
          </p>
          <button
            onClick={() => setFilterRequest('REQUESTED')}
            className="ml-auto text-xs font-semibold text-blue-700 border border-blue-300 px-3 py-1.5 rounded-lg hover:bg-blue-100 transition"
          >
            Review Now →
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-3 flex-wrap items-center">
        <input
          type="text"
          placeholder="Search student…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 w-52"
        />
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
          <option value="all">All Status</option>
          <option value="pending">Pending</option>
          <option value="overdue">Overdue</option>
          <option value="paid">Paid</option>
          <option value="waived">Waived</option>
        </select>
        <select value={filterRequest} onChange={e => setFilterRequest(e.target.value)}
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
          <option value="all">All Requests</option>
          <option value="REQUESTED">Awaiting Approval</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="NONE">No Request</option>
        </select>
        <select value={filterBatch} onChange={e => setFilterBatch(e.target.value)}
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
          <option value="all">All Batches</option>
          {batches.map(b => <option key={b.id} value={b.name}>{b.name}</option>)}
        </select>
        {(filterStatus !== 'all' || filterRequest !== 'all' || filterBatch !== 'all' || search) && (
          <button onClick={() => { setFilterStatus('all'); setFilterRequest('all'); setFilterBatch('all'); setSearch('') }}
            className="text-sm text-gray-500 hover:text-gray-700 underline">
            Clear filters
          </button>
        )}
        <span className="text-sm text-gray-400 ml-auto">{filtered.length} record{filtered.length !== 1 ? 's' : ''}</span>
      </div>

      {/* Table */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-left">
                <th className="px-4 py-3 font-semibold text-gray-700">Student</th>
                <th className="px-4 py-3 font-semibold text-gray-700">Installment</th>
                <th className="px-4 py-3 font-semibold text-gray-700">Due Date</th>
                <th className="px-4 py-3 font-semibold text-gray-700 text-right">Amount</th>
                <th className="px-4 py-3 font-semibold text-gray-700 text-center">Status</th>
                <th className="px-4 py-3 font-semibold text-gray-700 text-center">Request</th>
                <th className="px-4 py-3 font-semibold text-gray-700 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-12 text-center text-gray-400">No records found</td></tr>
              )}
              {filtered.map(fee => {
                const effectiveStatus = fee.status === 'pending' && fee.due_date < today ? 'overdue' : fee.status
                const reqStatus = fee.payment_request_status ?? 'NONE'
                return (
                  <tr key={fee.id} className="hover:bg-gray-50 transition">
                    <td className="px-4 py-3">
                      <div className="font-medium text-gray-900">{fee.student_name}</div>
                      <div className="text-xs text-gray-400">{fee.batch_name}{fee.student_code ? ` · ${fee.student_code}` : ''}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-gray-900">#{fee.installment_no} {fee.label ? `— ${fee.label}` : ''}</div>
                    </td>
                    <td className="px-4 py-3 text-gray-600 whitespace-nowrap">
                      {new Date(fee.due_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                      {fee.paid_at && (
                        <div className="text-xs text-emerald-600">
                          Paid: {new Date(fee.paid_at).toLocaleDateString('en-IN')}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-gray-900 tabular-nums">
                      ₹{Number(fee.amount).toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`text-xs font-medium px-2 py-1 rounded-full border capitalize ${STATUS_COLORS[effectiveStatus] ?? 'bg-gray-100 text-gray-600 border-gray-200'}`}>
                        {effectiveStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div>
                        <span className={`text-xs font-medium px-2 py-1 rounded-full border capitalize ${REQ_COLORS[reqStatus] ?? 'bg-gray-100 text-gray-500 border-gray-200'}`}>
                          {reqStatus === 'NONE' ? '—' : reqStatus.charAt(0) + reqStatus.slice(1).toLowerCase()}
                        </span>
                        {fee.payment_request_note && (
                          <div className="text-xs text-gray-400 mt-1 max-w-[140px] truncate" title={fee.payment_request_note}>
                            "{fee.payment_request_note}"
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-2">
                        {reqStatus === 'REQUESTED' && (
                          <>
                            <button onClick={() => { setActionModal({ fee, type: 'approve' }); setActionNote(''); setActionMethod('cash') }}
                              className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg hover:bg-emerald-100 transition">
                              ✅ Approve
                            </button>
                            <button onClick={() => { setActionModal({ fee, type: 'reject' }); setActionNote('') }}
                              className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 px-3 py-1.5 rounded-lg hover:bg-red-100 transition">
                              ❌ Reject
                            </button>
                          </>
                        )}
                        {fee.status !== 'paid' && reqStatus !== 'REQUESTED' && (
                          <button onClick={() => { setActionModal({ fee, type: 'mark_paid' }); setActionNote(''); setActionMethod('cash') }}
                            className="text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-3 py-1.5 rounded-lg hover:bg-blue-100 transition">
                            Mark Paid
                          </button>
                        )}
                        {fee.status === 'paid' && (
                          <span className="text-xs text-gray-400">
                            {fee.payment_method ?? 'cash'}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Action Modal */}
      {actionModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4">
            <h2 className="text-lg font-bold text-gray-900">
              {actionModal.type === 'approve' ? '✅ Approve Payment'
               : actionModal.type === 'reject' ? '❌ Reject Request'
               : '💰 Mark as Paid'}
            </h2>
            <div className="bg-gray-50 rounded-xl p-4 text-sm space-y-1">
              <p><span className="text-gray-500">Student:</span> <strong>{actionModal.fee.student_name}</strong></p>
              <p><span className="text-gray-500">Installment:</span> #{actionModal.fee.installment_no} {actionModal.fee.label ? `— ${actionModal.fee.label}` : ''}</p>
              <p><span className="text-gray-500">Amount:</span> <strong>₹{Number(actionModal.fee.amount).toLocaleString('en-IN')}</strong></p>
              {actionModal.fee.payment_request_note && (
                <p><span className="text-gray-500">Student Note:</span> "{actionModal.fee.payment_request_note}"</p>
              )}
            </div>

            {(actionModal.type === 'approve' || actionModal.type === 'mark_paid') && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Payment Method</label>
                <select value={actionMethod} onChange={e => setActionMethod(e.target.value)}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="cheque">Cheque</option>
                  <option value="dd">Demand Draft</option>
                  <option value="other">Other</option>
                </select>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Note {actionModal.type !== 'reject' ? '(optional)' : '(reason for rejection)'}
              </label>
              <textarea
                value={actionNote}
                onChange={e => setActionNote(e.target.value)}
                rows={3}
                placeholder={actionModal.type === 'reject' ? 'Reason for rejection…' : 'Any note…'}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              />
            </div>

            <div className="flex gap-3 justify-end">
              <button onClick={() => { setActionModal(null); setActionNote('') }}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition">
                Cancel
              </button>
              <button onClick={handleAction} disabled={actioning}
                className={`px-5 py-2 text-sm font-semibold text-white rounded-lg transition disabled:opacity-60
                  ${actionModal.type === 'reject' ? 'bg-red-600 hover:bg-red-700' : 'bg-emerald-600 hover:bg-emerald-700'}`}>
                {actioning ? 'Processing…'
                  : actionModal.type === 'approve' ? 'Approve & Mark Paid'
                  : actionModal.type === 'reject' ? 'Reject Request'
                  : 'Confirm Mark Paid'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function StatCard({ label, value, color, bg, alert = false }: {
  label: string; value: string | number; color: string; bg: string; alert?: boolean
}) {
  return (
    <div className={`${bg} border border-gray-200 rounded-xl p-4 relative`}>
      {alert && <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-red-500 animate-pulse" />}
      <p className={`text-xl font-bold tabular-nums ${color}`}>{value}</p>
      <p className="text-xs text-gray-500 mt-0.5">{label}</p>
    </div>
  )
}
