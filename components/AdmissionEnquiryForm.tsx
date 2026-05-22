'use client'
// components/AdmissionEnquiryForm.tsx
// Shown on the landing page when admission_open = true.
// Fetches real open batches from /api/public/open-batches — live, no hardcoding.
// Submits to /api/public/enquiry — no auth needed.

import { useState, useEffect } from 'react'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

type Batch = { id: string; name: string; description?: string }

export default function AdmissionEnquiryForm({ onClose }: { onClose: () => void }) {
  const { config } = useGlobalConfig()
  const color     = config?.primary_color   ?? '#01696f'
  const secondary = config?.secondary_color ?? '#059669'

  const [batches, setBatches]   = useState<Batch[]>([])
  const [note, setNote]         = useState<string | null>(null)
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
      .then(data => {
        setBatches(data.batches ?? [])
        setNote(data.note ?? null)
      })
      .catch(() => {})
      .finally(() => setBatchLoading(false))
  }, [])

  const set = (k: keyof typeof form, v: string) => setForm(p => ({ ...p, [k]: v }))

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const selectedBatch = batches.find(b => b.id === form.batch_id)
      const res = await fetch('/api/public/enquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name:             form.name,
          phone:            form.phone,
          email:            form.email,
          class_interested: selectedBatch?.name ?? form.batch_id,
          message:          form.message,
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md relative overflow-hidden max-h-[90vh] flex flex-col">

        {/* Top colour bar — uses institute primary colour */}
        <div className="h-1.5 shrink-0" style={{ background: `linear-gradient(90deg, ${color}, ${secondary})` }} />

        {/* Header */}
        <div className="px-6 pt-5 pb-3 flex items-start justify-between shrink-0">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Apply for Admission</h2>
            <p className="text-sm text-gray-500 mt-0.5">Fill in your details — we'll get back to you shortly.</p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition text-xl leading-none mt-0.5 ml-4 shrink-0"
          >✕</button>
        </div>

        {/* Admin note — shown if set in Settings > Admissions */}
        {note && (
          <div
            className="mx-6 mb-3 px-4 py-2.5 rounded-xl text-sm font-medium shrink-0"
            style={{ background: `${color}15`, color, border: `1px solid ${color}30` }}
          >
            📌 {note}
          </div>
        )}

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
              {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                  ❌ {error}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                {/* Name */}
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

                {/* Phone */}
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

                {/* Email */}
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

                {/* Batch dropdown — live from DB */}
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-gray-600 mb-1">Batch / Course Interested In</label>
                  {batchLoading ? (
                    <div className="w-full px-3 py-2.5 text-sm border border-gray-200 rounded-xl bg-gray-50 text-gray-400 animate-pulse">
                      Loading available batches…
                    </div>
                  ) : batches.length === 0 ? (
                    <div className="w-full px-3 py-2.5 text-sm border border-amber-200 rounded-xl bg-amber-50 text-amber-700">
                      ℹ️ No specific batches open right now — mention your preference in the message below.
                    </div>
                  ) : (
                    <select
                      value={form.batch_id}
                      onChange={e => set('batch_id', e.target.value)}
                      className="w-full px-3 py-2.5 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 bg-white"
                    >
                      <option value="">Select a batch…</option>
                      {batches.map(b => (
                        <option key={b.id} value={b.id}>
                          {b.name}{b.description ? ` — ${b.description}` : ''}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {/* Message */}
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
    </div>
  )
}
