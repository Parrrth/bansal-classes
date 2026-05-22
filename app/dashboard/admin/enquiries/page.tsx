'use client'
// app/dashboard/admin/enquiries/page.tsx
// Admin enquiries management page — shows all admission enquiries submitted via the landing page form.
// Features: filter by status, inline status update, delete, batch info display.

import { useEffect, useState, useCallback } from 'react'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

type EnquiryStatus = 'new' | 'contacted' | 'enrolled' | 'not_interested'

interface Enquiry {
  id: string
  name: string
  phone: string
  email: string | null
  class_interested: string | null
  batch_id: string | null
  batch_name: string | null
  message: string | null
  status: EnquiryStatus
  source: string
  created_at: string
  updated_at: string
}

const STATUS_OPTIONS: { value: EnquiryStatus | 'all'; label: string; color: string }[] = [
  { value: 'all',            label: 'All',            color: '#6b7280' },
  { value: 'new',            label: 'New',            color: '#3b82f6' },
  { value: 'contacted',      label: 'Contacted',      color: '#f59e0b' },
  { value: 'enrolled',       label: 'Enrolled',       color: '#10b981' },
  { value: 'not_interested', label: 'Not Interested', color: '#ef4444' },
]

const STATUS_BADGE: Record<EnquiryStatus, string> = {
  new:            'bg-blue-100 text-blue-700',
  contacted:      'bg-amber-100 text-amber-700',
  enrolled:       'bg-emerald-100 text-emerald-700',
  not_interested: 'bg-red-100 text-red-700',
}

export default function EnquiriesPage() {
  const { config } = useGlobalConfig()
  const color = config?.primary_color ?? '#01696f'

  const [enquiries, setEnquiries]     = useState<Enquiry[]>([])
  const [loading, setLoading]         = useState(true)
  const [filter, setFilter]           = useState<EnquiryStatus | 'all'>('all')
  const [deleting, setDeleting]       = useState<string | null>(null)
  const [updating, setUpdating]       = useState<string | null>(null)
  const [selected, setSelected]       = useState<Enquiry | null>(null)

  const fetchEnquiries = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/enquiries')
      const data = await res.json()
      setEnquiries(Array.isArray(data) ? data : [])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchEnquiries() }, [fetchEnquiries])

  async function updateStatus(id: string, status: EnquiryStatus) {
    setUpdating(id)
    await fetch('/api/admin/enquiries', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    })
    setEnquiries(prev => prev.map(e => e.id === id ? { ...e, status } : e))
    if (selected?.id === id) setSelected(prev => prev ? { ...prev, status } : null)
    setUpdating(null)
  }

  async function deleteEnquiry(id: string) {
    if (!confirm('Delete this enquiry? This cannot be undone.')) return
    setDeleting(id)
    await fetch('/api/admin/enquiries', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    })
    setEnquiries(prev => prev.filter(e => e.id !== id))
    if (selected?.id === id) setSelected(null)
    setDeleting(null)
  }

  const filtered = filter === 'all' ? enquiries : enquiries.filter(e => e.status === filter)

  const counts = STATUS_OPTIONS.reduce((acc, s) => {
    acc[s.value] = s.value === 'all'
      ? enquiries.length
      : enquiries.filter(e => e.status === s.value).length
    return acc
  }, {} as Record<string, number>)

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Admission Enquiries</h1>
          <p className="text-sm text-gray-500 mt-0.5">All applications submitted via the admission form on your website.</p>
        </div>
        <button
          onClick={fetchEnquiries}
          className="px-4 py-2 text-sm font-medium text-white rounded-lg transition hover:opacity-90"
          style={{ background: color }}
        >
          ↻ Refresh
        </button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {STATUS_OPTIONS.map(s => (
          <button
            key={s.value}
            onClick={() => setFilter(s.value as EnquiryStatus | 'all')}
            className={`rounded-xl p-4 text-left transition border-2 ${
              filter === s.value ? 'border-current shadow-md' : 'border-transparent'
            } bg-white shadow-sm hover:shadow-md`}
            style={{ color: filter === s.value ? s.color : '#374151' }}
          >
            <p className="text-2xl font-bold">{counts[s.value] ?? 0}</p>
            <p className="text-xs font-medium mt-0.5 opacity-80">{s.label}</p>
          </button>
        ))}
      </div>

      {/* Main content */}
      <div className="flex gap-6">
        {/* List */}
        <div className="flex-1 bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-gray-400">Loading enquiries…</div>
          ) : filtered.length === 0 ? (
            <div className="p-12 text-center">
              <div className="text-4xl mb-3">📭</div>
              <p className="text-gray-500 font-medium">No enquiries{filter !== 'all' ? ` with status "${filter}"` : ''}</p>
              <p className="text-sm text-gray-400 mt-1">When students submit the admission form, they'll appear here.</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {filtered.map(e => (
                <div
                  key={e.id}
                  onClick={() => setSelected(selected?.id === e.id ? null : e)}
                  className={`flex items-center gap-4 px-5 py-4 cursor-pointer transition hover:bg-gray-50 ${
                    selected?.id === e.id ? 'bg-indigo-50' : ''
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <p className="font-semibold text-gray-900 truncate">{e.name}</p>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_BADGE[e.status]}`}>
                        {e.status.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="text-sm text-gray-500">
                      {e.phone}
                      {e.batch_name ? ` · ${e.batch_name}` : e.class_interested ? ` · ${e.class_interested}` : ''}
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {new Date(e.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={e.status}
                      onChange={ev => { ev.stopPropagation(); updateStatus(e.id, ev.target.value as EnquiryStatus) }}
                      onClick={ev => ev.stopPropagation()}
                      disabled={updating === e.id}
                      className="text-xs border border-gray-200 rounded-lg px-2 py-1 bg-white focus:outline-none"
                    >
                      {STATUS_OPTIONS.filter(s => s.value !== 'all').map(s => (
                        <option key={s.value} value={s.value}>{s.label}</option>
                      ))}
                    </select>
                    <button
                      onClick={ev => { ev.stopPropagation(); deleteEnquiry(e.id) }}
                      disabled={deleting === e.id}
                      className="text-gray-300 hover:text-red-500 transition text-lg leading-none"
                      title="Delete"
                    >🗑</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Detail panel */}
        {selected && (
          <div className="w-80 shrink-0 bg-white rounded-2xl shadow-sm border border-gray-100 p-5 space-y-4 h-fit sticky top-6">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-gray-900">Enquiry Details</h3>
              <button onClick={() => setSelected(null)} className="text-gray-400 hover:text-gray-600 text-lg">✕</button>
            </div>
            <div className="space-y-3 text-sm">
              <div><p className="text-xs text-gray-400 font-medium uppercase tracking-wide">Name</p><p className="text-gray-900 font-medium">{selected.name}</p></div>
              <div><p className="text-xs text-gray-400 font-medium uppercase tracking-wide">Phone</p>
                <a href={`tel:${selected.phone}`} className="font-medium hover:underline" style={{ color }}>{selected.phone}</a>
              </div>
              {selected.email && (
                <div><p className="text-xs text-gray-400 font-medium uppercase tracking-wide">Email</p>
                  <a href={`mailto:${selected.email}`} className="font-medium hover:underline" style={{ color }}>{selected.email}</a>
                </div>
              )}
              <div>
                <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">Batch Interested In</p>
                <p className="text-gray-900">{selected.batch_name || selected.class_interested || '—'}</p>
              </div>
              {selected.message && (
                <div><p className="text-xs text-gray-400 font-medium uppercase tracking-wide">Message</p><p className="text-gray-700">{selected.message}</p></div>
              )}
              <div><p className="text-xs text-gray-400 font-medium uppercase tracking-wide">Submitted</p>
                <p className="text-gray-700">{new Date(selected.created_at).toLocaleString('en-IN')}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400 font-medium uppercase tracking-wide mb-1">Update Status</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {STATUS_OPTIONS.filter(s => s.value !== 'all').map(s => (
                    <button
                      key={s.value}
                      onClick={() => updateStatus(selected.id, s.value as EnquiryStatus)}
                      className={`text-xs py-1.5 rounded-lg font-medium transition border ${
                        selected.status === s.value
                          ? 'text-white border-transparent'
                          : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300'
                      }`}
                      style={selected.status === s.value ? { background: s.color, borderColor: s.color } : {}}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
              <button
                onClick={() => deleteEnquiry(selected.id)}
                className="w-full py-2 text-xs font-medium text-red-600 border border-red-200 rounded-lg hover:bg-red-50 transition"
              >
                Delete Enquiry
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
