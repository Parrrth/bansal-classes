'use client'
// app/dashboard/admin/enquiries/page.tsx
// Admin enquiries management page — shows all admission enquiry submissions

import { useEffect, useState } from 'react'

type Enquiry = {
  id: string
  name: string
  phone: string
  email: string | null
  class_interested: string | null
  message: string | null
  status: 'new' | 'contacted' | 'enrolled' | 'not_interested'
  created_at: string
}

const STATUS_LABELS: Record<Enquiry['status'], string> = {
  new: 'New',
  contacted: 'Contacted',
  enrolled: 'Enrolled',
  not_interested: 'Not Interested',
}

const STATUS_COLORS: Record<Enquiry['status'], string> = {
  new: 'bg-blue-100 text-blue-700',
  contacted: 'bg-yellow-100 text-yellow-700',
  enrolled: 'bg-green-100 text-green-700',
  not_interested: 'bg-gray-100 text-gray-500',
}

export default function EnquiriesPage() {
  const [enquiries, setEnquiries] = useState<Enquiry[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'all' | Enquiry['status']>('all')
  const [updating, setUpdating] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)

  async function load() {
    setLoading(true)
    const res = await fetch('/api/admin/enquiries')
    const data = await res.json()
    if (Array.isArray(data)) setEnquiries(data)
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  async function updateStatus(id: string, status: Enquiry['status']) {
    setUpdating(id)
    await fetch('/api/admin/enquiries', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    })
    setEnquiries(prev => prev.map(e => e.id === id ? { ...e, status } : e))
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
    setDeleting(null)
  }

  const filtered = filter === 'all' ? enquiries : enquiries.filter(e => e.status === filter)

  const counts = {
    all: enquiries.length,
    new: enquiries.filter(e => e.status === 'new').length,
    contacted: enquiries.filter(e => e.status === 'contacted').length,
    enrolled: enquiries.filter(e => e.status === 'enrolled').length,
    not_interested: enquiries.filter(e => e.status === 'not_interested').length,
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Admission Enquiries</h1>
          <p className="text-sm text-gray-500 mt-1">Manage leads from the landing page enquiry form</p>
        </div>
        <button onClick={load} className="px-4 py-2 text-sm bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition">
          🔄 Refresh
        </button>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {([
          { label: 'Total', key: 'all', color: 'bg-blue-50 text-blue-700 border-blue-100' },
          { label: 'New', key: 'new', color: 'bg-indigo-50 text-indigo-700 border-indigo-100' },
          { label: 'Contacted', key: 'contacted', color: 'bg-yellow-50 text-yellow-700 border-yellow-100' },
          { label: 'Enrolled', key: 'enrolled', color: 'bg-green-50 text-green-700 border-green-100' },
        ] as { label: string; key: keyof typeof counts; color: string }[]).map(({ label, key, color }) => (
          <button
            key={key}
            onClick={() => setFilter(key === 'all' ? 'all' : key as Enquiry['status'])}
            className={`p-4 rounded-xl border text-left transition hover:opacity-80 ${color} ${
              filter === key ? 'ring-2 ring-offset-1 ring-blue-400' : ''
            }`}
          >
            <div className="text-2xl font-bold">{counts[key]}</div>
            <div className="text-xs font-medium mt-0.5">{label}</div>
          </button>
        ))}
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2 flex-wrap">
        {(['all', 'new', 'contacted', 'enrolled', 'not_interested'] as const).map(s => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`px-3 py-1.5 text-sm rounded-full border transition ${
              filter === s
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-gray-600 border-gray-300 hover:border-blue-400'
            }`}
          >
            {s === 'all' ? `All (${counts.all})` : `${STATUS_LABELS[s]} (${counts[s]})`}
          </button>
        ))}
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex items-center justify-center h-40">
          <div className="animate-spin h-8 w-8 rounded-full border-b-2 border-blue-600" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <div className="text-4xl mb-3">📋</div>
          <p className="font-medium">No enquiries {filter !== 'all' ? `with status "${STATUS_LABELS[filter as Enquiry['status']]}"` : 'yet'}</p>
          <p className="text-sm mt-1">Enquiries from the landing page form will appear here</p>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Name</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Phone</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Email</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Class</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Message</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Date</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map(e => (
                  <tr key={e.id} className="hover:bg-gray-50 transition">
                    <td className="px-4 py-3 font-medium text-gray-900">{e.name}</td>
                    <td className="px-4 py-3">
                      <a href={`tel:${e.phone}`} className="text-blue-600 hover:underline">{e.phone}</a>
                    </td>
                    <td className="px-4 py-3 text-gray-500">{e.email || '—'}</td>
                    <td className="px-4 py-3 text-gray-600">{e.class_interested || '—'}</td>
                    <td className="px-4 py-3 text-gray-500 max-w-[180px] truncate" title={e.message || ''}>
                      {e.message || '—'}
                    </td>
                    <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                      {new Date(e.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[e.status]}`}>
                        {STATUS_LABELS[e.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <select
                          value={e.status}
                          disabled={updating === e.id}
                          onChange={ev => updateStatus(e.id, ev.target.value as Enquiry['status'])}
                          className="text-xs border border-gray-300 rounded-lg px-2 py-1 bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                        >
                          <option value="new">New</option>
                          <option value="contacted">Contacted</option>
                          <option value="enrolled">Enrolled</option>
                          <option value="not_interested">Not Interested</option>
                        </select>
                        <button
                          onClick={() => deleteEnquiry(e.id)}
                          disabled={deleting === e.id}
                          className="text-red-400 hover:text-red-600 transition text-xs px-1"
                          title="Delete"
                        >
                          {deleting === e.id ? '…' : '🗑️'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
