// app/dashboard/student/fees/page.tsx
'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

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
  notes: string | null
}

export default function StudentFeesPage() {
  const [installments, setInstallments] = useState<Installment[]>([])
  const [loading, setLoading] = useState(true)
  const [requesting, setRequesting] = useState<string | null>(null)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const totalAmount = installments.reduce((s, i) => s + i.amount, 0)
  const totalPaid = installments.filter(i => i.status === 'PAID').reduce((s, i) => s + i.amount, 0)
  const totalDue = totalAmount - totalPaid
  const overdue = installments.filter(i =>
    i.status === 'UNPAID' && new Date(i.due_date) < new Date()
  ).length

  useEffect(() => { load() }, [])

  async function load() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setLoading(false); return }

    const { data: studentData } = await supabase
      .from('students')
      .select('id')
      .eq('auth_user_id', user.id)
      .single()

    if (!studentData) { setLoading(false); return }

    const { data } = await supabase
      .from('fee_installments')
      .select('id, installment_no, label, due_date, amount, status, paid_at, payment_request_status, payment_request_note, notes')
      .eq('student_id', studentData.id)
      .order('installment_no')

    setInstallments(data ?? [])
    setLoading(false)
  }

  async function requestPayment(installmentId: string) {
    setRequesting(installmentId)
    setMessage(null)

    const { error } = await supabase
      .from('fee_installments')
      .update({
        payment_request_status: 'REQUESTED',
        payment_requested_at: new Date().toISOString(),
      })
      .eq('id', installmentId)

    if (error) {
      setMessage({ type: 'error', text: 'Could not send request. Try again.' })
    } else {
      setMessage({ type: 'success', text: 'Payment request sent to admin.' })
      load()
    }
    setRequesting(null)
    setTimeout(() => setMessage(null), 5000)
  }

  const statusConfig: Record<string, { label: string; cls: string }> = {
    PAID:   { label: 'Paid',   cls: 'bg-green-50 text-green-700 border-green-100' },
    UNPAID: { label: 'Unpaid', cls: 'bg-red-50 text-red-600 border-red-100' },
  }

  const requestConfig: Record<string, { label: string; cls: string }> = {
    NONE:     { label: '',          cls: '' },
    REQUESTED:{ label: 'Requested', cls: 'bg-amber-50 text-amber-700 border-amber-100' },
    APPROVED: { label: 'Approved',  cls: 'bg-green-50 text-green-700 border-green-100' },
    REJECTED: { label: 'Rejected',  cls: 'bg-red-50 text-red-600 border-red-100' },
  }

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Fee Details</h1>
        <p className="text-sm text-gray-500 mt-0.5">Your installments and payment status</p>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-24 bg-white border border-gray-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white border border-gray-200 rounded-xl px-4 py-4">
              <p className="text-xs text-gray-500 font-medium">Total Fees</p>
              <p className="text-xl font-bold text-gray-900 tabular-nums mt-1">
                ₹{totalAmount.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="bg-white border border-gray-200 rounded-xl px-4 py-4">
              <p className="text-xs text-gray-500 font-medium">Paid</p>
              <p className="text-xl font-bold text-green-600 tabular-nums mt-1">
                ₹{totalPaid.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="bg-white border border-gray-200 rounded-xl px-4 py-4">
              <p className="text-xs text-gray-500 font-medium">Due</p>
              <p className="text-xl font-bold text-red-600 tabular-nums mt-1">
                ₹{totalDue.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="bg-white border border-gray-200 rounded-xl px-4 py-4">
              <p className="text-xs text-gray-500 font-medium">Overdue</p>
              <p className={`text-xl font-bold tabular-nums mt-1 ${overdue > 0 ? 'text-red-600' : 'text-gray-400'}`}>
                {overdue}
              </p>
              <p className="text-xs text-gray-400">installment{overdue !== 1 ? 's' : ''}</p>
            </div>
          </div>

          {/* Message */}
          {message && (
            <div className={`px-4 py-3 rounded-lg text-sm border ${
              message.type === 'success'
                ? 'bg-green-50 text-green-700 border-green-100'
                : 'bg-red-50 text-red-700 border-red-100'
            }`}>{message.text}</div>
          )}

          {/* Installments */}
          {installments.length === 0 ? (
            <div className="bg-white border border-gray-200 rounded-xl py-16
                            flex flex-col items-center text-gray-400">
              <span className="text-4xl mb-3">💳</span>
              <p className="text-sm font-medium text-gray-500">No fee installments yet</p>
            </div>
          ) : (
            <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
              <div className="divide-y divide-gray-50">
                {installments.map(inst => {
                  const sc = statusConfig[inst.status] ?? { label: inst.status, cls: 'bg-gray-100 text-gray-600 border-gray-200' }
                  const rc = requestConfig[inst.payment_request_status] ?? requestConfig['NONE']
                  const isOverdue = inst.status === 'UNPAID' && new Date(inst.due_date) < new Date()
                  const canRequest = inst.status === 'UNPAID' && inst.payment_request_status === 'NONE'

                  return (
                    <div key={inst.id}
                         className={`flex items-start gap-4 px-5 py-4
                                     ${isOverdue ? 'bg-red-50/30' : ''}`}>
                      {/* Installment number */}
                      <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center
                                      text-xs font-bold text-gray-600 flex-shrink-0 mt-0.5">
                        {inst.installment_no}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-semibold text-gray-900">
                            {inst.label || `Installment ${inst.installment_no}`}
                          </p>
                          <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${sc.cls}`}>
                            {sc.label}
                          </span>
                          {rc.label && (
                            <span className={`text-xs px-2 py-0.5 rounded-full border ${rc.cls}`}>
                              {rc.label}
                            </span>
                          )}
                          {isOverdue && (
                            <span className="text-xs text-red-600 font-medium">⚠ Overdue</span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 mt-0.5 flex-wrap text-xs text-gray-500">
                          <span>Due: {new Date(inst.due_date).toLocaleDateString('en-IN', {
                            day: 'numeric', month: 'short', year: 'numeric',
                          })}</span>
                          {inst.paid_at && (
                            <span className="text-green-600">
                              Paid: {new Date(inst.paid_at).toLocaleDateString('en-IN', {
                                day: 'numeric', month: 'short', year: 'numeric',
                              })}
                            </span>
                          )}
                        </div>
                        {inst.payment_request_status === 'REJECTED' && inst.payment_request_note && (
                          <p className="text-xs text-red-600 mt-1">
                            Rejection note: {inst.payment_request_note}
                          </p>
                        )}
                        {inst.notes && (
                          <p className="text-xs text-gray-400 mt-1">{inst.notes}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-3 flex-shrink-0 text-right">
                        <p className="text-sm font-bold text-gray-900 tabular-nums">
                          ₹{inst.amount.toLocaleString('en-IN')}
                        </p>
                        {canRequest && (
                          <button
                            onClick={() => requestPayment(inst.id)}
                            disabled={requesting === inst.id}
                            className="text-xs px-3 py-1.5 bg-blue-700 text-white rounded-lg
                                       hover:bg-blue-800 transition disabled:opacity-50 font-medium"
                          >
                            {requesting === inst.id ? '…' : 'Mark Paid'}
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Footer total */}
              <div className="flex items-center justify-between px-5 py-3 bg-gray-50 border-t border-gray-200">
                <span className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
                  Total
                </span>
                <span className="text-sm font-bold text-gray-900 tabular-nums">
                  ₹{totalAmount.toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          )}

          <p className="text-xs text-gray-400 text-center">
            To report a payment issue, contact the admin. Click "Mark Paid" to notify admin after you've paid.
          </p>
        </>
      )}
    </div>
  )
}