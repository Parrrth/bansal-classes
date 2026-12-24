// app/dashboard/student/fees/FeesContent.tsx
'use client'

import { useEffect, useState, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useGlobalConfig } from '@/context/GlobalConfigContext'
import { useStudentContext } from '@/context/StudentContext'
import ReceiptModal from '@/components/admin/ReceiptModal'

/* ─── Types ───────────────────────────────────────────────────────────────── */
type Installment = {
  id: string
  installment_no: number
  label: string | null
  due_date: string
  amount: number
  status: string
  paid_at: string | null
  payment_method: string | null
  approval_note: string | null
  payment_request_status: string
  payment_request_note: string | null
  rejection_reason: string | null
  notes: string | null
}

type ReceiptPayload = {
  student_name: string
  student_code?: string | null
  batch_name?: string | null
  installment_no: number
  label?: string | null
  amount: number
  paid_at?: string | null
  payment_method?: string | null
  approval_note?: string | null
}

const METHOD_LABELS: Record<string, string> = {
  cash: 'Cash', upi: 'UPI', bank_transfer: 'Bank Transfer',
  cheque: 'Cheque', dd: 'Demand Draft', online: 'Online', other: 'Other',
}

/* ═══════════════════════════════════════════════════════════════════════════ */
export default function FeesContent() {
  const { config } = useGlobalConfig()
  const currencySymbol = config?.fee_currency_symbol ?? '₹'

  // ISSUE-008 fix: consume context — no duplicate DB roundtrip
  const { student, loaded: studentLoaded } = useStudentContext()

  const [installments, setInstallments] = useState<Installment[]>([])
  const [loading,    setLoading]        = useState(true)
  const [error,      setError]          = useState<string | null>(null)
  const [requesting, setRequesting]     = useState<string | null>(null)
  const [cancelling, setCancelling]     = useState<string | null>(null)
  const [noteModal,  setNoteModal]      = useState<string | null>(null)
  const [noteText,   setNoteText]       = useState('')
  const [toast,      setToast]          = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  // ISSUE-005: receipt state
  const [receiptData, setReceiptData] = useState<ReceiptPayload | null>(null)

  const today = new Date().toISOString().split('T')[0]

  // Keep channel ref so we can clean up on unmount
  const channelRef = useRef<ReturnType<ReturnType<typeof createClient>['channel']> | null>(null)

  /* ── Derived totals ── */
  const totalAmount = installments.reduce((s, i) => s + Number(i.amount), 0)
  const totalPaid   = installments.filter(i => i.status === 'paid' || i.status === 'waived').reduce((s, i) => s + Number(i.amount), 0)
  const totalDue    = installments.filter(i => i.status !== 'paid' && i.status !== 'waived').reduce((s, i) => s + Number(i.amount), 0)
  const overdue     = installments.filter(i => i.status === 'pending' && i.due_date < today).length

  /* ── Toast helper ── */
  function showToast(text: string, type: 'success' | 'error' = 'success') {
    setToast({ text, type })
    setTimeout(() => setToast(null), 5000)
  }

  /* ── Load installments ── */
  function fmt(n: number) {
    return `${currencySymbol}${n.toLocaleString('en-IN')}`
  }

  useEffect(() => {
    // Wait until StudentContext has resolved
    if (!studentLoaded) return
    if (!student) { setLoading(false); return }

    const supabase = createClient()
    const studentId = student.id

    async function load() {
      setLoading(true); setError(null)
      // ISSUE-006 + 007: add payment_method + approval_note to SELECT
      const { data, error: fErr } = await supabase
        .from('fee_installments')
        .select('id, installment_no, label, due_date, amount, status, paid_at, payment_method, approval_note, payment_request_status, payment_request_note, rejection_reason, notes')
        .eq('student_id', studentId)
        .order('installment_no')
      if (fErr) {
        setError('Could not load fee details. Please refresh.')
      } else {
        setInstallments(data ?? [])
      }
      setLoading(false)
    }

    load().then(() => {
      // ISSUE-009: realtime subscription — studentId is already stable from context
      if (channelRef.current) supabase.removeChannel(channelRef.current)
      channelRef.current = supabase
        .channel(`fees-student-${studentId}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'fee_installments', filter: `student_id=eq.${studentId}` },
          () => { load() },
        )
        .subscribe()
    })

    return () => {
      if (channelRef.current) supabase.removeChannel(channelRef.current)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [student?.id, studentLoaded])

  /* ── Payment actions ── */
  // Go through the API routes: they verify ownership/state and write the audit log.
  async function postPaymentAction(url: string, body: Record<string, unknown>, okText: string) {
    try {
      const res  = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const json = await res.json()
      if (!res.ok) { showToast(json.error ?? 'Something went wrong. Please try again.', 'error'); return false }
      showToast(okText)
      return true
    } catch {
      showToast('Network error. Please try again.', 'error')
      return false
    }
  }

  function patchInstallment(id: string, changes: Partial<Installment>) {
    setInstallments(prev => prev.map(i => i.id === id ? { ...i, ...changes } : i))
  }

  async function requestPayment(installmentId: string, note: string) {
    setRequesting(installmentId)
    const ok = await postPaymentAction(
      '/api/student/request-payment',
      { installment_id: installmentId, payment_request_note: note || null },
      'Payment request submitted. Admin will review shortly.',
    )
    if (ok) {
      patchInstallment(installmentId, { payment_request_status: 'REQUESTED', payment_request_note: note || null })
      setNoteModal(null)
      setNoteText('')
    }
    setRequesting(null)
  }

  async function cancelRequest(installmentId: string) {
    setCancelling(installmentId)
    const ok = await postPaymentAction(
      '/api/student/cancel-payment-request',
      { installment_id: installmentId },
      'Payment request cancelled.',
    )
    if (ok) patchInstallment(installmentId, { payment_request_status: 'NONE', payment_request_note: null })
    setCancelling(null)
  }

  /* ── Badge helpers ── */
  function statusBadge(status: string) {
    switch (status) {
      case 'paid':    return 'bg-green-50 text-green-700 border-green-200'
      case 'waived':  return 'bg-blue-50 text-blue-700 border-blue-200'
      case 'overdue': return 'bg-red-50 text-red-700 border-red-200'
      case 'pending': return 'bg-amber-50 text-amber-700 border-amber-200'
      default:        return 'bg-gray-50 text-gray-600 border-gray-200'
    }
  }

  function reqBadge(s: string) {
    switch (s) {
      case 'REQUESTED': return 'bg-amber-50 text-amber-700 border-amber-200'
      case 'APPROVED':  return 'bg-green-50 text-green-700 border-green-200'
      case 'REJECTED':  return 'bg-red-50 text-red-700 border-red-200'
      default:          return ''
    }
  }

  /* ── Skeletons ── */
  if (!studentLoaded || loading) return (
    <div className="space-y-4 max-w-3xl mx-auto">
      <div className="h-7 w-40 bg-gray-200 rounded-lg animate-pulse" />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-20 bg-gray-200 rounded-xl animate-pulse" />
        ))}
      </div>
      {[...Array(3)].map((_, i) => (
        <div key={i} className="h-24 bg-gray-200 rounded-xl animate-pulse" />
      ))}
    </div>
  )

  /* ─── Render ──────────────────────────────────────────────────────────── */
  return (
    <div className="max-w-3xl mx-auto space-y-5">

      {/* ISSUE-005: ReceiptModal — reuses the admin component directly */}
      {receiptData && (
        <ReceiptModal
          data={receiptData}
          onClose={() => setReceiptData(null)}
        />
      )}

      {/* Toast */}
      {toast && (
        <div className={`fixed top-5 right-5 z-50 px-5 py-3 rounded-xl shadow-lg text-sm font-medium transition-all
          ${toast.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'}`}>
          {toast.text}
        </div>
      )}

      <div>
        <h1 className="text-xl font-bold text-gray-900">Fee Details</h1>
        <p className="text-sm text-gray-500 mt-0.5">Your installment schedule and payment status</p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-5 py-4 text-sm text-red-700">
          ⚠️ {error}
        </div>
      )}

      {/* Summary cards */}
      {installments.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Total Fee',     value: fmt(totalAmount), color: 'text-gray-900' },
            { label: 'Paid / Waived', value: fmt(totalPaid),   color: 'text-green-600' },
            { label: 'Remaining',     value: fmt(totalDue),    color: totalDue > 0 ? 'text-red-600' : 'text-gray-400' },
            { label: 'Overdue',       value: String(overdue),  color: overdue > 0 ? 'text-red-600' : 'text-gray-400' },
          ].map(s => (
            <div key={s.label} className="bg-white border border-gray-200 rounded-xl px-4 py-4">
              <p className="text-xs text-gray-500 font-medium">{s.label}</p>
              <p className={`text-xl font-bold tabular-nums mt-1 ${s.color}`}>{s.value}</p>
            </div>
          ))}
        </div>
      )}

      {installments.length === 0 ? (
        <div className="flex flex-col items-center py-16 text-center">
          <span className="text-5xl mb-4">💳</span>
          <h3 className="text-base font-semibold text-gray-800">No fee installments</h3>
          <p className="text-sm text-gray-500 mt-1 max-w-xs">
            Your fee schedule will appear here once set up by admin
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {installments.map(inst => {
            const isOverdue = inst.status === 'pending' && inst.due_date < today
            const effectiveStatus = isOverdue ? 'overdue' : inst.status
            const isPaid  = inst.status === 'paid' || inst.status === 'waived'
            const hasReq  = inst.payment_request_status && inst.payment_request_status !== 'NONE'

            return (
              <div key={inst.id} className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
                <div className="px-5 py-4 flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">

                    {/* Title + badges */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold text-gray-900">
                        {inst.label ?? `Installment ${inst.installment_no}`}
                      </p>
                      <span className={`text-xs px-2 py-0.5 rounded-full border font-medium capitalize ${statusBadge(effectiveStatus)}`}>
                        {effectiveStatus}
                      </span>
                      {hasReq && (
                        <span className={`text-xs px-2 py-0.5 rounded-full border font-medium capitalize ${reqBadge(inst.payment_request_status)}`}>
                          {inst.payment_request_status === 'REQUESTED' ? '⏳ Pending review' : inst.payment_request_status.toLowerCase()}
                        </span>
                      )}
                    </div>

                    {/* Due / Paid dates */}
                    <p className="text-xs text-gray-400 mt-1">
                      Due: {new Date(inst.due_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                      {inst.paid_at && (
                        <> · Paid: {new Date(inst.paid_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</>
                      )}
                    </p>

                    {/* ISSUE-006: payment method */}
                    {inst.payment_method && (
                      <p className="text-xs text-gray-500 mt-0.5">
                        💳 Paid via {METHOD_LABELS[inst.payment_method] ?? inst.payment_method}
                      </p>
                    )}

                    {/* ISSUE-007: approval note from admin */}
                    {inst.approval_note && (
                      <p className="text-xs text-emerald-700 mt-0.5">
                        ✅ Admin note: {inst.approval_note}
                      </p>
                    )}

                    {/* Rejection reason */}
                    {inst.rejection_reason && (
                      <p className="text-xs text-red-600 mt-1">❌ Rejected: {inst.rejection_reason}</p>
                    )}

                    {/* Internal notes */}
                    {inst.notes && (
                      <p className="text-xs text-gray-500 mt-1">📝 {inst.notes}</p>
                    )}
                  </div>

                  <p className="text-lg font-bold tabular-nums text-gray-900 flex-shrink-0">
                    {fmt(inst.amount)}
                  </p>
                </div>

                {/* Action row */}
                <div className="px-5 pb-4 flex items-center gap-2 flex-wrap">
                  {/* ISSUE-005: receipt button for paid/waived rows */}
                  {isPaid && student && (
                    <button
                      onClick={() => setReceiptData({
                        student_name:   student.name,
                        student_code:   student.student_code,
                        batch_name:     student.batch_name,
                        installment_no: inst.installment_no,
                        label:          inst.label,
                        amount:         inst.amount,
                        paid_at:        inst.paid_at,
                        payment_method: inst.payment_method,
                        approval_note:  inst.approval_note,
                      })}
                      className="text-xs px-3 py-1.5 rounded-lg bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100 transition"
                    >
                      🧾 View Receipt
                    </button>
                  )}

                  {/* Payment request actions for pending/overdue */}
                  {(inst.status === 'pending' || effectiveStatus === 'overdue') && (
                    inst.payment_request_status === 'REQUESTED' ? (
                      <button
                        onClick={() => cancelRequest(inst.id)}
                        disabled={cancelling === inst.id}
                        className="text-xs px-3 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 transition disabled:opacity-60"
                      >
                        {cancelling === inst.id ? 'Cancelling…' : 'Cancel Request'}
                      </button>
                    ) : inst.payment_request_status !== 'APPROVED' ? (
                      <button
                        onClick={() => setNoteModal(inst.id)}
                        disabled={requesting === inst.id}
                        className="text-xs px-3 py-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition disabled:opacity-60"
                      >
                        {requesting === inst.id ? 'Requesting…' : 'Request Payment Confirmation'}
                      </button>
                    ) : null
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Note modal */}
      {noteModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30"
          onClick={() => setNoteModal(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-xl border border-gray-200 p-5 w-full max-w-md space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <h3 className="text-sm font-semibold text-gray-900">Add a note (optional)</h3>
            <textarea
              value={noteText}
              onChange={e => setNoteText(e.target.value)}
              placeholder="e.g. Payment done via UPI on 28 May…"
              rows={3}
              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setNoteModal(null)}
                className="px-4 py-2 text-sm text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 transition"
              >
                Cancel
              </button>
              <button
                onClick={() => requestPayment(noteModal, noteText)}
                disabled={requesting === noteModal}
                className="px-4 py-2 text-sm font-semibold text-white bg-emerald-600 rounded-xl hover:bg-emerald-700 transition disabled:opacity-60"
              >
                Submit Request
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
