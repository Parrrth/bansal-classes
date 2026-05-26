// app/dashboard/student/fees/FeesContent.tsx
'use client'

import { useEffect, useState, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

const supabase = createClient()

type Installment = {
  id: string
  installment_no: number
  label: string | null
  due_date: string
  amount: number
  status: string
  paid_at: string | null
  payment_request_status: string
  payment_request_note: string | null
  rejection_reason: string | null
  notes: string | null
}

export default function FeesContent() {
  const { config } = useGlobalConfig()
  const currencySymbol = config?.fee_currency_symbol ?? '₹'

  const [installments, setInstallments] = useState<Installment[]>([])
  const [loading,    setLoading]        = useState(true)
  const [error,      setError]          = useState<string | null>(null)
  const [requesting, setRequesting]     = useState<string | null>(null)
  const [cancelling, setCancelling]     = useState<string | null>(null)
  const [noteModal,  setNoteModal]      = useState<string | null>(null)
  const [noteText,   setNoteText]       = useState('')
  const [message,    setMessage]        = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [downloading, setDownloading]   = useState<string | null>(null)
  const today = new Date().toISOString().split('T')[0]

  // Keep studentId in a ref so the Realtime channel filter stays stable
  const studentIdRef = useRef<string | null>(null)

  const totalAmount = installments.reduce((s, i) => s + Number(i.amount), 0)
  const totalPaid   = installments.filter(i => i.status === 'paid' || i.status === 'waived').reduce((s, i) => s + Number(i.amount), 0)
  const totalDue    = installments.filter(i => i.status !== 'paid' && i.status !== 'waived').reduce((s, i) => s + Number(i.amount), 0)
  const overdue     = installments.filter(i => i.status === 'pending' && i.due_date < today).length

  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null

    async function init() {
      await load()

      if (!studentIdRef.current) return

      channel = supabase
        .channel(`fees-student-${studentIdRef.current}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'fee_installments',
            filter: `student_id=eq.${studentIdRef.current}`,
          },
          () => { load() }
        )
        .subscribe()
    }

    init()

    return () => {
      if (channel) supabase.removeChannel(channel)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function load() {
    setLoading(true); setError(null)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { setLoading(false); return }
      const { data: s, error: sErr } = await supabase.from('students').select('id').eq('auth_user_id', user.id).single()
      if (sErr || !s) { setLoading(false); return }
      studentIdRef.current = s.id
      const { data, error: fErr } = await supabase
        .from('fee_installments')
        .select('id, installment_no, label, due_date, amount, status, paid_at, payment_request_status, payment_request_note, rejection_reason, notes')
        .eq('student_id', s.id)
        .order('installment_no')
      if (fErr) { setError('Could not load fee details. Please refresh.'); setLoading(false); return }
      setInstallments(data ?? [])
    } catch { setError('Network error. Please refresh.') }
    finally { setLoading(false) }
  }

  async function requestPayment(installmentId: string, note: string) {
    setRequesting(installmentId); setNoteModal(null); setNoteText(''); setMessage(null)
    try {
      const res = await fetch('/api/student/request-payment', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ installment_id: installmentId, payment_request_note: note || null }),
      })
      const json = await res.json()
      if (!res.ok) setMessage({ type: 'error', text: json?.error ?? 'Could not send request.' })
      else { setMessage({ type: 'success', text: 'Payment request sent to admin.' }); load() }
    } catch { setMessage({ type: 'error', text: 'Network error.' }) }
    setRequesting(null)
    setTimeout(() => setMessage(null), 5000)
  }

  async function cancelRequest(installmentId: string) {
    setCancelling(installmentId); setMessage(null)
    try {
      const res = await fetch('/api/student/cancel-payment-request', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ installment_id: installmentId }),
      })
      const json = await res.json()
      if (!res.ok) setMessage({ type: 'error', text: json?.error ?? 'Could not cancel request.' })
      else { setMessage({ type: 'success', text: 'Payment request cancelled.' }); load() }
    } catch { setMessage({ type: 'error', text: 'Network error.' }) }
    setCancelling(null)
    setTimeout(() => setMessage(null), 5000)
  }

  async function downloadReceipt(installmentId: string) {
    setDownloading(installmentId)
    try {
      const res = await fetch(`/api/admin/fees/receipt/${installmentId}`)
      if (!res.ok) {
        const json = await res.json().catch(() => ({}))
        setMessage({ type: 'error', text: json?.error ?? 'Could not generate receipt.' })
        setTimeout(() => setMessage(null), 5000)
        return
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      const cd = res.headers.get('content-disposition')
      const nameMatch = cd?.match(/filename="(.+)"/)
      a.download = nameMatch?.[1] ?? `fee-receipt-${installmentId}.pdf`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch {
      setMessage({ type: 'error', text: 'Network error while downloading receipt.' })
      setTimeout(() => setMessage(null), 5000)
    } finally {
      setDownloading(null)
    }
  }

  const statusConfig: Record<string, { label: string; cls: string }> = {
    paid:    { label: 'Paid',    cls: 'bg-green-50 text-green-700 border-green-100' },
    pending: { label: 'Pending', cls: 'bg-amber-50 text-amber-700 border-amber-100' },
    overdue: { label: 'Overdue', cls: 'bg-red-50 text-red-600 border-red-100' },
    waived:  { label: 'Waived',  cls: 'bg-gray-100 text-gray-500 border-gray-200' },
  }
  const requestConfig: Record<string, { label: string; cls: string }> = {
    NONE:      { label: '',           cls: '' },
    REQUESTED: { label: 'Requested',  cls: 'bg-amber-50 text-amber-700 border-amber-100' },
    APPROVED:  { label: '✓ Approved', cls: 'bg-green-50 text-green-700 border-green-100' },
    REJECTED:  { label: 'Rejected',   cls: 'bg-red-50 text-red-600 border-red-100' },
  }

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Fee Details</h1>
        <p className="text-sm text-gray-500 mt-0.5">Your installments and payment status</p>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-24 bg-white border border-gray-100 rounded-xl animate-pulse" />)}
        </div>
      ) : error ? (
        <div className="bg-red-50 border border-red-200 rounded-xl px-5 py-8 flex flex-col items-center text-center">
          <span className="text-3xl mb-3">⚠️</span>
          <p className="text-sm text-red-700 font-medium">{error}</p>
          <button onClick={load} className="mt-4 text-xs font-medium px-4 py-2 bg-white border border-red-200 rounded-lg hover:bg-red-50 text-red-700 transition">Try again</button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white border border-gray-200 rounded-xl px-4 py-4"><p className="text-xs text-gray-500 font-medium">Total Fees</p><p className="text-xl font-bold text-gray-900 tabular-nums mt-1">{currencySymbol}{totalAmount.toLocaleString('en-IN')}</p></div>
            <div className="bg-white border border-gray-200 rounded-xl px-4 py-4"><p className="text-xs text-gray-500 font-medium">Paid</p><p className="text-xl font-bold text-green-600 tabular-nums mt-1">{currencySymbol}{totalPaid.toLocaleString('en-IN')}</p></div>
            <div className="bg-white border border-gray-200 rounded-xl px-4 py-4"><p className="text-xs text-gray-500 font-medium">Due</p><p className="text-xl font-bold text-red-600 tabular-nums mt-1">{currencySymbol}{totalDue.toLocaleString('en-IN')}</p></div>
            <div className="bg-white border border-gray-200 rounded-xl px-4 py-4"><p className="text-xs text-gray-500 font-medium">Overdue</p><p className={`text-xl font-bold tabular-nums mt-1 ${overdue > 0 ? 'text-red-600' : 'text-gray-400'}`}>{overdue}</p><p className="text-xs text-gray-400">installment{overdue !== 1 ? 's' : ''}</p></div>
          </div>

          {message && (
            <div className={`px-4 py-3 rounded-lg text-sm border ${
              message.type === 'success' ? 'bg-green-50 text-green-700 border-green-100' : 'bg-red-50 text-red-700 border-red-100'
            }`}>{message.text}</div>
          )}

          {installments.length === 0 ? (
            <div className="bg-white border border-gray-200 rounded-xl py-16 flex flex-col items-center text-gray-400">
              <span className="text-4xl mb-3">💳</span>
              <p className="text-sm font-medium text-gray-500">No fee records</p>
              <p className="text-xs text-gray-400 mt-1">Your fee details will appear here</p>
            </div>
          ) : (
            <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
              <div className="divide-y divide-gray-50">
                {installments.map(inst => {
                  const effectiveStatus = inst.status === 'pending' && inst.due_date < today ? 'overdue' : inst.status
                  const sc = statusConfig[effectiveStatus] ?? { label: effectiveStatus, cls: 'bg-gray-100 text-gray-600 border-gray-200' }
                  const rc = requestConfig[inst.payment_request_status] ?? requestConfig['NONE']
                  const canRequest = (
                    inst.status !== 'paid' &&
                    inst.status !== 'waived' &&
                    ['NONE', 'REJECTED'].includes(inst.payment_request_status)
                  )
                  const canCancel = inst.payment_request_status === 'REQUESTED'
                  const isPaid = inst.status === 'paid'
                  return (
                    <div key={inst.id} className={`flex items-start gap-4 px-5 py-4 ${effectiveStatus === 'overdue' ? 'bg-red-50/30' : ''}`}>
                      <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-xs font-bold text-gray-600 flex-shrink-0 mt-0.5">{inst.installment_no}</div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-semibold text-gray-900">{inst.label || `Installment ${inst.installment_no}`}</p>
                          <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${sc.cls}`}>{sc.label}</span>
                          {rc.label && <span className={`text-xs px-2 py-0.5 rounded-full border ${rc.cls}`}>{rc.label}</span>}
                        </div>
                        <div className="flex items-center gap-3 mt-0.5 flex-wrap text-xs text-gray-500">
                          <span>Due: {new Date(inst.due_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                          {inst.paid_at && <span className="text-green-600">✓ Paid: {new Date(inst.paid_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>}
                        </div>
                        {inst.payment_request_status === 'REJECTED' && (inst.rejection_reason || inst.payment_request_note) && (
                          <p className="text-xs text-red-600 mt-1">Reason: {inst.rejection_reason || inst.payment_request_note}</p>
                        )}
                        {inst.payment_request_status === 'APPROVED' && !isPaid && (
                          <p className="text-xs text-amber-600 mt-1">Payment approved — admin will mark it paid shortly.</p>
                        )}
                        {inst.notes && <p className="text-xs text-gray-400 mt-1">{inst.notes}</p>}
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0 text-right flex-wrap justify-end">
                        <p className="text-sm font-bold text-gray-900 tabular-nums">{currencySymbol}{Number(inst.amount).toLocaleString('en-IN')}</p>
                        {isPaid && (
                          <button
                            onClick={() => downloadReceipt(inst.id)}
                            disabled={downloading === inst.id}
                            title="Download PDF Receipt"
                            className="text-xs px-3 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 transition disabled:opacity-50 font-medium flex items-center gap-1"
                          >
                            {downloading === inst.id ? (
                              <span className="inline-block w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                            ) : '🧾'}
                            {downloading === inst.id ? 'Generating…' : 'Receipt'}
                          </button>
                        )}
                        {canRequest && (
                          <button onClick={() => { setNoteModal(inst.id); setNoteText('') }}
                            disabled={requesting === inst.id}
                            className="text-xs px-3 py-1.5 bg-blue-700 text-white rounded-lg hover:bg-blue-800 transition disabled:opacity-50 font-medium">
                            {requesting === inst.id ? '…' : 'Notify Admin'}
                          </button>
                        )}
                        {canCancel && (
                          <button
                            onClick={() => cancelRequest(inst.id)}
                            disabled={cancelling === inst.id}
                            className="text-xs px-3 py-1.5 bg-gray-100 text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-200 transition disabled:opacity-50 font-medium">
                            {cancelling === inst.id ? '…' : 'Cancel Request'}
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
              <div className="flex items-center justify-between px-5 py-3 bg-gray-50 border-t border-gray-200">
                <span className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Total</span>
                <span className="text-sm font-bold text-gray-900 tabular-nums">{currencySymbol}{totalAmount.toLocaleString('en-IN')}</span>
              </div>
            </div>
          )}
          <p className="text-xs text-gray-400 text-center">Click &ldquo;Notify Admin&rdquo; after paying to send a confirmation request.</p>
        </>
      )}

      {noteModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 space-y-4">
            <h2 className="text-base font-bold text-gray-900">Send Payment Request</h2>
            <p className="text-sm text-gray-500">Add an optional note for the admin (e.g. payment reference, date paid).</p>
            <textarea value={noteText} onChange={e => setNoteText(e.target.value)} rows={3}
              placeholder="E.g. Paid via UPI on 8 May, ref #12345…"
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
            <div className="flex gap-3 justify-end">
              <button onClick={() => { setNoteModal(null); setNoteText('') }}
                className="px-4 py-2 text-sm text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition">Cancel</button>
              <button onClick={() => requestPayment(noteModal!, noteText)}
                className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition">Send Request</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
