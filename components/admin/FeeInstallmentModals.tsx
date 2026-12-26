// components/admin/FeeInstallmentModals.tsx
// Self-contained Edit / Delete / Mark-Unpaid modals for fee installments.
// Import once into fees/page.tsx and pass the required state + setters.
'use client'

import CloseOnEscape from '@/components/ui/CloseOnEscape'

const PAYMENT_METHODS = ['cash','upi','bank_transfer','cheque','dd','online','other']
const PAYMENT_METHOD_LABELS: Record<string,string> = {
  cash:'Cash', upi:'UPI', bank_transfer:'Bank Transfer',
  cheque:'Cheque', dd:'Demand Draft', online:'Online', other:'Other',
}

export type FeeRecord = {
  id: string
  student_name: string
  batch_name: string | null
  installment_no: number
  label: string | null
  due_date: string
  amount: number
  status: string
  approval_note: string | null
  payment_method: string | null
}

/* ═══════════════════════ EDIT MODAL ═══════════════════════════════════════ */
export function EditInstallmentModal({
  fee,
  form,
  setForm,
  saving,
  onSave,
  onClose,
}: {
  fee: FeeRecord
  form: { label: string; due_date: string; amount: string; notes: string }
  setForm: React.Dispatch<React.SetStateAction<{ label: string; due_date: string; amount: string; notes: string }>>
  saving: boolean
  onSave: () => void
  onClose: () => void
}) {
  const isPaidOrWaived = fee.status === 'paid' || fee.status === 'waived'

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <CloseOnEscape onClose={onClose} />
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div>
            <h2 className="text-base font-bold text-gray-900">✏️ Edit Installment</h2>
            <p className="text-xs text-gray-400 mt-0.5">
              {fee.student_name} · #{fee.installment_no}{fee.label ? ` — ${fee.label}` : ''}
            </p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700 text-xl">✕</button>
        </div>

        <div className="p-5 space-y-4">
          {isPaidOrWaived && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-800">
              ⚠️ This installment is <strong>{fee.status}</strong>. You can still edit the label and notes, but changing the amount or due date on a settled record is not recommended. Proceed with care.
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Label</label>
            <input
              value={form.label}
              onChange={e => setForm(p => ({ ...p, label: e.target.value }))}
              placeholder="e.g. Term 1 Fee"
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Due Date</label>
              <input
                type="date"
                value={form.due_date}
                onChange={e => setForm(p => ({ ...p, due_date: e.target.value }))}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Amount (₹)</label>
              <input
                type="number" min="0"
                value={form.amount}
                onChange={e => setForm(p => ({ ...p, amount: e.target.value }))}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Internal Note (optional)</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={e => setForm(p => ({ ...p, notes: e.target.value }))}
              placeholder="Reason for edit, adjustment notes…"
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 px-5 pb-5">
          <button onClick={onClose}
            className="px-4 py-2 text-sm text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200">Cancel</button>
          <button
            onClick={onSave}
            disabled={saving || !form.due_date || !form.amount}
            className="px-5 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 transition">
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ═══════════════════════ DELETE MODAL ═════════════════════════════════════ */
export function DeleteInstallmentModal({
  fee,
  deleting,
  onDelete,
  onClose,
}: {
  fee: FeeRecord
  deleting: boolean
  onDelete: () => void
  onClose: () => void
}) {
  const isBlocked = fee.status === 'paid' || fee.status === 'waived'

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <CloseOnEscape onClose={onClose} />
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h2 className="text-base font-bold text-gray-900">🗑 Delete Installment</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700 text-xl">✕</button>
        </div>

        <div className="p-5 space-y-4">
          <div className="bg-gray-50 rounded-xl p-4 space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Student</span>
              <span className="font-medium text-gray-900">{fee.student_name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Installment</span>
              <span className="font-medium text-gray-900">#{fee.installment_no}{fee.label ? ` — ${fee.label}` : ''}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Amount</span>
              <span className="font-bold text-gray-900">₹{fee.amount.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Status</span>
              <span className={`font-semibold capitalize ${
                fee.status === 'paid' ? 'text-emerald-700' :
                fee.status === 'waived' ? 'text-gray-500' : 'text-amber-600'
              }`}>{fee.status}</span>
            </div>
          </div>

          {isBlocked ? (
            <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3">
              <p className="text-sm font-semibold text-red-800">🚫 Cannot Delete</p>
              <p className="text-xs text-red-700 mt-1">
                {fee.status === 'paid'
                  ? 'This installment has already been paid. To correct a payment error, use "Mark Unpaid" to revert it to pending first, then delete.'
                  : 'Waived installments cannot be deleted. Contact a super-admin if this was recorded in error.'}
              </p>
            </div>
          ) : (
            <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3">
              <p className="text-sm font-semibold text-red-800">⚠️ This action is permanent</p>
              <p className="text-xs text-red-700 mt-1">
                Deleting this installment will permanently remove it. This cannot be undone. Only pending installments can be deleted.
              </p>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3 px-5 pb-5">
          <button onClick={onClose}
            className="px-4 py-2 text-sm text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200">Cancel</button>
          {!isBlocked && (
            <button
              onClick={onDelete}
              disabled={deleting}
              className="px-5 py-2 text-sm font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50 transition">
              {deleting ? 'Deleting…' : '🗑 Yes, Delete'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

/* ═══════════════════════ MARK UNPAID MODAL ════════════════════════════════ */
export function MarkUnpaidModal({
  fee,
  note,
  setNote,
  saving,
  onSave,
  onClose,
}: {
  fee: FeeRecord
  note: string
  setNote: (v: string) => void
  saving: boolean
  onSave: () => void
  onClose: () => void
}) {
  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <CloseOnEscape onClose={onClose} />
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div>
            <h2 className="text-base font-bold text-gray-900">↩ Mark as Unpaid</h2>
            <p className="text-xs text-gray-400 mt-0.5">Revert this installment back to pending</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700 text-xl">✕</button>
        </div>

        <div className="p-5 space-y-4">
          <div className="bg-gray-50 rounded-xl p-4 space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Student</span>
              <span className="font-medium text-gray-900">{fee.student_name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Installment</span>
              <span className="font-medium text-gray-900">#{fee.installment_no}{fee.label ? ` — ${fee.label}` : ''}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Amount</span>
              <span className="font-bold text-gray-900">₹{fee.amount.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Current Status</span>
              <span className={`font-semibold capitalize ${
                fee.status === 'paid' ? 'text-emerald-700' : 'text-gray-500'
              }`}>{fee.status}</span>
            </div>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-800">
            ⚠️ This will revert the installment to <strong>pending</strong> and clear payment details. Use this only to correct an accidental or erroneous payment record.
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Reason / Note (optional)</label>
            <textarea
              rows={2}
              value={note}
              onChange={e => setNote(e.target.value)}
              placeholder="e.g. Cheque bounced, entry error…"
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 px-5 pb-5">
          <button onClick={onClose}
            className="px-4 py-2 text-sm text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200">Cancel</button>
          <button
            onClick={onSave}
            disabled={saving}
            className="px-5 py-2 text-sm font-semibold text-white bg-amber-600 rounded-lg hover:bg-amber-700 disabled:opacity-50 transition">
            {saving ? 'Reverting…' : '↩ Mark as Unpaid'}
          </button>
        </div>
      </div>
    </div>
  )
}
