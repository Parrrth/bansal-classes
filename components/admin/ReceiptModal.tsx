// components/admin/ReceiptModal.tsx
'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type ReceiptData = {
  student_name: string
  student_code?: string | null
  batch_name?: string | null
  installment_no: number
  label?: string | null
  amount: number
  paid_at?: string | null
  payment_method?: string | null
  approval_note?: string | null
  receipt_no?: string
}

const METHOD_LABELS: Record<string, string> = {
  cash: 'Cash', upi: 'UPI', bank_transfer: 'Bank Transfer',
  cheque: 'Cheque', dd: 'Demand Draft', online: 'Online', other: 'Other',
}

export default function ReceiptModal({
  data,
  onClose,
  instituteName: propInstituteName,
}: {
  data: ReceiptData
  onClose: () => void
  /** Optional override — if not passed, fetched from app_settings */
  instituteName?: string
}) {
  const [instituteName, setInstituteName] = useState(propInstituteName ?? '')
  const [instituteTagline, setInstituteTagline] = useState('')

  // Fetch institute name from app_settings if not passed as prop
  useEffect(() => {
    if (propInstituteName) return
    supabase
      .from('app_settings')
      .select('value')
      .eq('key', 'institute_name')
      .single()
      .then(({ data: row }) => {
        if (row?.value) setInstituteName(row.value)
        else setInstituteName('Bansal Classes') // fallback
      })
    supabase
      .from('app_settings')
      .select('value')
      .eq('key', 'institute_tagline')
      .single()
      .then(({ data: row }) => {
        if (row?.value) setInstituteTagline(row.value)
      })
  }, [propInstituteName])

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  const paidDate = data.paid_at
    ? new Date(data.paid_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
    : new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })

  const receiptNo = data.receipt_no ??
    `RCP-${Date.now().toString().slice(-6)}`

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">

        {/* Actions bar (hidden when printing) */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100 print:hidden">
          <h2 className="text-sm font-semibold text-gray-700">Fee Receipt</h2>
          <div className="flex gap-2">
            <button
              onClick={() => window.print()}
              className="text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-3 py-1.5 rounded-lg hover:bg-blue-100 transition">
              🖨 Print
            </button>
            <button
              onClick={onClose}
              className="text-xs text-gray-500 hover:text-gray-700 px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50">
              ✕ Close
            </button>
          </div>
        </div>

        {/* Receipt body */}
        <div id="receipt-print-area" className="p-6 space-y-4">

          {/* Institute header — driven by app_settings */}
          <div className="text-center border-b border-dashed border-gray-300 pb-4">
            <p className="text-lg font-bold text-gray-900">
              {instituteName || 'Loading…'}
            </p>
            {instituteTagline && (
              <p className="text-xs text-gray-400 mt-0.5">{instituteTagline}</p>
            )}
            <p className="text-xs text-gray-500 mt-1">Fee Payment Receipt</p>
          </div>

          {/* Receipt meta */}
          <div className="flex justify-between text-xs text-gray-500">
            <span>Receipt No: <strong className="text-gray-800">{receiptNo}</strong></span>
            <span>Date: <strong className="text-gray-800">{paidDate}</strong></span>
          </div>

          {/* Student info */}
          <div className="bg-gray-50 rounded-xl p-4 space-y-1.5">
            <Row label="Student Name" value={data.student_name} />
            {data.student_code && <Row label="Student ID" value={data.student_code} />}
            {data.batch_name && <Row label="Batch" value={data.batch_name} />}
          </div>

          {/* Fee details */}
          <div className="bg-gray-50 rounded-xl p-4 space-y-1.5">
            <Row
              label="Installment"
              value={`#${data.installment_no}${data.label ? ` — ${data.label}` : ''}`}
            />
            <Row
              label="Payment Method"
              value={data.payment_method ? (METHOD_LABELS[data.payment_method] ?? data.payment_method) : 'Cash'}
            />
            {data.approval_note && <Row label="Note" value={data.approval_note} />}
          </div>

          {/* Amount */}
          <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-xl px-5 py-4">
            <span className="text-sm font-semibold text-emerald-800">Amount Paid</span>
            <span className="text-2xl font-bold text-emerald-700 tabular-nums">
              ₹{data.amount.toLocaleString('en-IN')}
            </span>
          </div>

          {/* Footer */}
          <div className="text-center text-xs text-gray-400 border-t border-dashed border-gray-200 pt-4">
            <p>This is a computer-generated receipt.</p>
            <p className="mt-0.5">Thank you for your payment!</p>
          </div>
        </div>
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-gray-500">{label}</span>
      <span className="font-medium text-gray-900 text-right max-w-[60%]">{value}</span>
    </div>
  )
}
