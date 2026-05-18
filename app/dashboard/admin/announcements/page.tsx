// app/dashboard/admin/announcements/page.tsx
// Step 12: Urgent Announcements CRUD — admin dashboard view
'use client'

import { useEffect, useState } from 'react'

type Announcement = {
  id: string
  title: string
  body: string | null
  severity: 'info' | 'warning' | 'critical'
  target: 'public' | 'students' | 'all'
  is_active: boolean
  is_dismissible: boolean
  expires_at: string | null
  created_at: string
}

type FormState = {
  title: string
  body: string
  severity: 'info' | 'warning' | 'critical'
  target: 'public' | 'students' | 'all'
  is_dismissible: boolean
  expires_at: string
}

const EMPTY_FORM: FormState = {
  title: '',
  body: '',
  severity: 'info',
  target: 'all',
  is_dismissible: true,
  expires_at: '',
}

const SEVERITY_BADGE: Record<string, string> = {
  info:     'bg-blue-100 text-blue-700',
  warning:  'bg-amber-100 text-amber-700',
  critical: 'bg-red-100 text-red-700',
}

const SEVERITY_ICON: Record<string, string> = {
  info: '📢', warning: '⚠️', critical: '🚨',
}

const TARGET_LABEL: Record<string, string> = {
  public: 'Public site',
  students: 'Students only',
  all: 'Everyone',
}

export default function AdminAnnouncementsPage() {
  const [items, setItems]       = useState<Announcement[]>([])
  const [loading, setLoading]   = useState(true)
  const [saving, setSaving]     = useState(false)
  const [error, setError]       = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing]   = useState<Announcement | null>(null)
  const [form, setForm]         = useState<FormState>(EMPTY_FORM)

  async function load() {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/announcements')
      const { data } = await res.json()
      setItems(data ?? [])
    } catch {
      setError('Failed to load announcements.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  function openCreate() {
    setEditing(null)
    setForm(EMPTY_FORM)
    setShowForm(true)
  }

  function openEdit(a: Announcement) {
    setEditing(a)
    setForm({
      title: a.title,
      body: a.body ?? '',
      severity: a.severity,
      target: a.target,
      is_dismissible: a.is_dismissible,
      expires_at: a.expires_at ? a.expires_at.slice(0, 16) : '',
    })
    setShowForm(true)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const payload = {
        ...form,
        expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null,
      }
      const url    = editing ? `/api/admin/announcements/${editing.id}` : '/api/admin/announcements'
      const method = editing ? 'PATCH' : 'POST'
      const res    = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error ?? 'Save failed')
      setShowForm(false)
      await load()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  async function toggleActive(a: Announcement) {
    try {
      await fetch(`/api/admin/announcements/${a.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: !a.is_active }),
      })
      setItems(prev => prev.map(x => x.id === a.id ? { ...x, is_active: !x.is_active } : x))
    } catch {
      setError('Failed to update.')
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this announcement?')) return
    try {
      await fetch(`/api/admin/announcements/${id}`, { method: 'DELETE' })
      setItems(prev => prev.filter(x => x.id !== id))
    } catch {
      setError('Failed to delete.')
    }
  }

  return (
    <div className="p-4 lg:p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Urgent Announcements</h1>
          <p className="text-sm text-gray-500 mt-0.5">Site-wide banners shown to students or the public</p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition"
        >
          <span className="text-base">+</span> New Announcement
        </button>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
          <button onClick={() => setError(null)} className="ml-2 underline">Dismiss</button>
        </div>
      )}

      {/* Modal Form */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h2 className="text-lg font-semibold text-gray-900">
                {editing ? 'Edit Announcement' : 'New Announcement'}
              </h2>
              <button onClick={() => setShowForm(false)} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">&times;</button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Title <span className="text-red-500">*</span></label>
                <input
                  required
                  value={form.title}
                  onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="e.g. Holiday on 25th Dec"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Message</label>
                <textarea
                  rows={3}
                  value={form.body}
                  onChange={e => setForm(p => ({ ...p, body: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                  placeholder="Optional longer description…"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Severity</label>
                  <select
                    value={form.severity}
                    onChange={e => setForm(p => ({ ...p, severity: e.target.value as FormState['severity'] }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="info">📢 Info</option>
                    <option value="warning">⚠️ Warning</option>
                    <option value="critical">🚨 Critical</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Show to</label>
                  <select
                    value={form.target}
                    onChange={e => setForm(p => ({ ...p, target: e.target.value as FormState['target'] }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="all">Everyone</option>
                    <option value="public">Public site only</option>
                    <option value="students">Students only</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Expires at (optional)</label>
                <input
                  type="datetime-local"
                  value={form.expires_at}
                  onChange={e => setForm(p => ({ ...p, expires_at: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_dismissible}
                  onChange={e => setForm(p => ({ ...p, is_dismissible: e.target.checked }))}
                  className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                />
                Allow users to dismiss this banner
              </label>

              {error && <p className="text-sm text-red-600">{error}</p>}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition"
                >
                  {saving ? 'Saving…' : editing ? 'Save changes' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Table */}
      {loading ? (
        <div className="space-y-3">
          {[1,2,3].map(i => (
            <div key={i} className="h-16 bg-gray-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center text-gray-400">
          <span className="text-5xl mb-4">📢</span>
          <p className="font-medium text-gray-600">No announcements yet</p>
          <p className="text-sm mt-1">Create one to display a banner across the site.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map(a => (
            <div
              key={a.id}
              className={`flex items-start gap-4 p-4 rounded-xl border transition ${
                a.is_active
                  ? 'bg-white border-gray-200 shadow-sm'
                  : 'bg-gray-50 border-gray-200 opacity-60'
              }`}
            >
              <span className="text-2xl flex-shrink-0">{SEVERITY_ICON[a.severity]}</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-gray-900 text-sm">{a.title}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${SEVERITY_BADGE[a.severity]}`}>
                    {a.severity}
                  </span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                    {TARGET_LABEL[a.target]}
                  </span>
                  {!a.is_active && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-gray-200 text-gray-500">Inactive</span>
                  )}
                  {a.expires_at && new Date(a.expires_at) < new Date() && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-orange-100 text-orange-600">Expired</span>
                  )}
                </div>
                {a.body && <p className="text-xs text-gray-500 mt-0.5 truncate">{a.body}</p>}
                <p className="text-xs text-gray-400 mt-1">
                  Created {new Date(a.created_at).toLocaleDateString()}
                  {a.expires_at && ` · Expires ${new Date(a.expires_at).toLocaleString()}`}
                  {a.is_dismissible && ' · Dismissible'}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                {/* Active toggle */}
                <button
                  onClick={() => toggleActive(a)}
                  title={a.is_active ? 'Deactivate' : 'Activate'}
                  className={`relative inline-flex h-5 w-9 items-center rounded-full transition ${
                    a.is_active ? 'bg-indigo-600' : 'bg-gray-300'
                  }`}
                >
                  <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                    a.is_active ? 'translate-x-4' : 'translate-x-1'
                  }`} />
                </button>
                <button
                  onClick={() => openEdit(a)}
                  className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 transition text-sm"
                  title="Edit"
                >✏️</button>
                <button
                  onClick={() => handleDelete(a.id)}
                  className="p-1.5 rounded-lg text-red-400 hover:bg-red-50 transition text-sm"
                  title="Delete"
                >🗑️</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
