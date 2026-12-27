'use client'
// components/AdmissionEnquiryForm.tsx
// Fully dynamic admission enquiry form:
//  - Fetches live batches from /api/public/open-batches (uses admission_open_batches VIEW)
//  - Shows seats left, full badge, waitlist mode per batch
//  - Respects global show_admission_form + admission_open gates
//  - Sends batch_id + batch_name to /api/public/enquiry
//  - No hardcoded class names — all driven by actual DB batches

import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useGlobalConfig } from '@/context/GlobalConfigContext'
import { studentAccent } from '@/lib/studentAccent'
import CloseOnEscape from '@/components/ui/CloseOnEscape'

interface BatchOption {
  id: string
  name: string
  academic_year: string | null
  capacity: number | null
  seats_left: number | null
  admission_notes: string | null
  allow_waitlist: boolean
}

interface OpenBatchesResponse {
  admissionOpen: boolean
  showForm: boolean
  closedMessage: string | null
  note?: string | null
  batches: BatchOption[]
}

export default function AdmissionEnquiryForm({ onClose }: { onClose: () => void }) {
  const { config } = useGlobalConfig()
  const color     = config?.primary_color   ?? '#01696f'
  const secondary = studentAccent(config)

  const [gateData, setGateData]   = useState<OpenBatchesResponse | null>(null)
  const [batchLoading, setBatchLoading] = useState(true)

  const [form, setForm] = useState({
    name: '', phone: '', email: '', batch_id: '', message: '',
  })
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess]       = useState(false)
  const [error, setError]           = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/public/open-batches')
      .then(r => r.json())
      .then((data: OpenBatchesResponse) => {
        setGateData(data)
      })
      .catch(() => setGateData({ admissionOpen: false, showForm: false, closedMessage: null, batches: [] }))
      .finally(() => setBatchLoading(false))
  }, [])

  const set = (k: keyof typeof form, v: string) => setForm(p => ({ ...p, [k]: v }))

  const selectedBatch = gateData?.batches.find(b => b.id === form.batch_id) ?? null

  function getBatchLabel(b: BatchOption): string {
    const year = b.academic_year ? ` (${b.academic_year})` : ''
    if (b.seats_left === null) return `${b.name}${year}`
    if (b.seats_left <= 0 && b.allow_waitlist) return `${b.name}${year} — Waitlist only`
    if (b.seats_left <= 0) return `${b.name}${year} — Full`
    if (b.seats_left <= 5) return `${b.name}${year} — ${b.seats_left} seat${b.seats_left !== 1 ? 's' : ''} left!`
    return `${b.name}${year} — ${b.seats_left} seats left`
  }

  function isBatchDisabled(b: BatchOption): boolean {
    return b.seats_left !== null && b.seats_left <= 0 && !b.allow_waitlist
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const res = await fetch('/api/public/enquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name:       form.name,
          phone:      form.phone,
          email:      form.email,
          batch_id:   form.batch_id || null,
          batch_name: selectedBatch?.name ?? null,
          message:    form.message,
        }),
      })
      const data = await res.json()
      if (!res.ok || data.error) {
        setError(data.error || 'Submission failed. Please try again.')
      } else {
        setSuccess(true)
      }
    } catch {
      setError('Network error. Please check your connection and try again.')
    } finally {
      setSubmitting(false)
    }
  }

  // Rendered through a portal so no ancestor's transform/filter can turn
  // `position: fixed` into page-relative positioning.

  // Loading state
  if (batchLoading) {
    return createPortal(
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
        <CloseOnEscape onClose={onClose} />
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8 text-center">
          <div className="animate-spin h-8 w-8 border-4 border-gray-200 rounded-full mx-auto mb-3" style={{ borderTopColor: color }} />
          <p className="text-sm text-gray-500">Loading admission details…</p>
        </div>
      </div>,
      document.body
    )
  }

  // Admissions closed / form hidden
  if (gateData && (!gateData.admissionOpen || !gateData.showForm)) {
    return createPortal(
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
        <CloseOnEscape onClose={onClose} />
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md relative overflow-hidden">
          <div className="h-1.5" style={{ background: `linear-gradient(90deg, ${color}, ${secondary})` }} />
          <div className="px-6 py-8 text-center space-y-4">
            <div className="text-4xl">🚫</div>
            <h2 className="text-xl font-bold text-gray-900">Admissions Closed</h2>
            <p className="text-sm text-gray-500">
              {gateData.closedMessage || 'Admissions are currently closed. Please check back later.'}
            </p>
            <button
              onClick={onClose}
              className="w-full py-2.5 text-white rounded-xl font-medium transition"
              style={{ background: color }}
            >
              Close
            </button>
          </div>
        </div>
      </div>,
      document.body
    )
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
      <CloseOnEscape onClose={onClose} />
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md relative overflow-hidden max-h-[90vh] flex flex-col">

        <div className="h-1.5 shrink-0" style={{ background: `linear-gradient(90deg, ${color}, ${secondary})` }} />

        <div className="px-6 pt-5 pb-3 flex items-start justify-between shrink-0">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Apply for Admission</h2>
            <p className="text-sm text-gray-500 mt-0.5">Fill in your details — we'll get back to you shortly.</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="text-gray-400 hover:text-gray-600 transition text-xl leading-none mt-0.5 ml-4 shrink-0"
          >✕</button>
        </div>

        <div className="overflow-y-auto flex-1">
          {success ? (
            <div className="px-6 pb-8 text-center space-y-3 pt-4">
              <div className="text-5xl">🎉</div>
              <h3 className="text-lg font-semibold text-gray-900">Enquiry Submitted!</h3>
              <p className="text-sm text-gray-500">Thank you! Our team will contact you within 24 hours.</p>
              <button
                onClick={onClose}
                className="mt-2 w-full py-2.5 text-white rounded-xl font-medium transition"
                style={{ background: color }}
              >
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="px-6 pb-6 pt-1 space-y-4">
              {gateData?.note && (
                <p className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800 whitespace-pre-line">{gateData.note}</p>
              )}
              {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                  ❌ {error}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    required
                    value={form.name}
                    onChange={e => set('name', e.target.value)}
                    placeholder="e.g. Rahul Sharma"
                    className="w-full px-3 py-2.5 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 bg-white"
                    style={{ '--tw-ring-color': color } as React.CSSProperties}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Phone <span className="text-red-500">*</span>
                  </label>
                  <input
                    required
                    value={form.phone}
                    onChange={e => set('phone', e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-3 py-2.5 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Email</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={e => set('email', e.target.value)}
                    placeholder="Optional"
                    className="w-full px-3 py-2.5 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 bg-white"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Batch / Course Interested In
                  </label>
                  {gateData?.batches.length === 0 ? (
                    <div className="w-full px-3 py-2.5 text-sm border border-amber-200 rounded-xl bg-amber-50 text-amber-700">
                      ℹ️ No specific batches open right now — mention your preference in the message below.
                    </div>
                  ) : (
                    <>
                      <select
                        value={form.batch_id}
                        onChange={e => set('batch_id', e.target.value)}
                        className="w-full px-3 py-2.5 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 bg-white"
                      >
                        <option value="">Select a batch…</option>
                        {gateData?.batches.map(b => (
                          <option key={b.id} value={b.id} disabled={isBatchDisabled(b)}>
                            {getBatchLabel(b)}
                          </option>
                        ))}
                      </select>
                      {/* Admission note for selected batch */}
                      {selectedBatch?.admission_notes && (
                        <p
                          className="mt-1.5 text-xs px-3 py-2 rounded-lg"
                          style={{ background: `${color}12`, color }}
                        >
                          📌 {selectedBatch.admission_notes}
                        </p>
                      )}
                      {/* Waitlist notice */}
                      {selectedBatch && selectedBatch.seats_left !== null && selectedBatch.seats_left <= 0 && selectedBatch.allow_waitlist && (
                        <p className="mt-1.5 text-xs px-3 py-2 rounded-lg bg-amber-50 text-amber-700 border border-amber-200">
                          ⚠️ This batch is full. You can still apply — you'll be added to the waitlist.
                        </p>
                      )}
                    </>
                  )}
                </div>

                <div className="col-span-2">
                  <label className="block text-xs font-medium text-gray-600 mb-1">Message / Query</label>
                  <textarea
                    value={form.message}
                    onChange={e => set('message', e.target.value)}
                    placeholder="Any specific questions or information you'd like to know…"
                    rows={3}
                    className="w-full px-3 py-2.5 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 resize-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 text-white rounded-xl font-semibold disabled:opacity-60 transition shadow-md hover:opacity-90"
                style={{ background: `linear-gradient(135deg, ${color}, ${secondary})` }}
              >
                {submitting ? 'Submitting…' : 'Submit Enquiry →'}
              </button>
              <p className="text-center text-xs text-gray-400">We respect your privacy. No spam, ever.</p>
            </form>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}
