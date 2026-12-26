// app/dashboard/admin/announcements/page.tsx
// Notices shown on the student Announcements page (`announcements` table).
// Emergency banners are managed at /dashboard/admin/announcements/urgent.
'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import CloseOnEscape from '@/components/ui/CloseOnEscape'

type Announcement = {
  id: string
  title: string
  body: string | null
  target_role: string | null
  target_batch_id: string | null
  is_pinned: boolean | null
  is_draft: boolean
  expires_at: string | null
  created_at: string
  batches: { name: string } | null
}

type Batch = { id: string; name: string }

const EMPTY_FORM = {
  title: '',
  body: '',
  target_batch_id: '',
  is_pinned: false,
  is_draft: false,
  expires_at: '',
}

const INPUT = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500'

// ISO timestamp → value for <input type="datetime-local"> in the user's timezone
function toLocalInput(iso: string): string {
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

export default function AdminAnnouncementsPage() {
  const [items, setItems]       = useState<Announcement[]>([])
  const [batches, setBatches]   = useState<Batch[]>([])
  const [loading, setLoading]   = useState(true)
  const [saving, setSaving]     = useState(false)
  const [error, setError]       = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing]   = useState<Announcement | null>(null)
  const [form, setForm]         = useState(EMPTY_FORM)

  const load = useCallback(async () => {
    try {
      const res  = await fetch('/api/admin/announcements')
      const json = await res.json()
      if (!res.ok) throw new Error(json.error ?? 'Failed to load announcements.')
      setItems(json.announcements ?? [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load announcements.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
    createClient().from('batches').select('id, name').order('name')
      .then(({ data }) => setBatches(data ?? []))
  }, [load])

  function openCreate() {
    setEditing(null)
    setForm(EMPTY_FORM)
    setError(null)
    setShowForm(true)
  }

  function openEdit(a: Announcement) {
    setEditing(a)
    setForm({
      title: a.title,
      body: a.body ?? '',
      target_batch_id: a.target_batch_id ?? '',
      is_pinned: !!a.is_pinned,
      is_draft: a.is_draft,
      expires_at: a.expires_at ? toLocalInput(a.expires_at) : '',
    })
    setError(null)
    setShowForm(true)
  }

  async function send(url: string, method: string, payload?: unknown): Promise<boolean> {
    setError(null)
    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: payload === undefined ? undefined : JSON.stringify(payload),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error ?? 'Request failed')
      await load()
      return true
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed')
      return false
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    const ok = await send(
      editing ? `/api/admin/announcements/${editing.id}` : '/api/admin/announcements',
      editing ? 'PATCH' : 'POST',
      {
        ...form,
        target_batch_id: form.target_batch_id || null,
        expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null,
      },
    )
    if (ok) setShowForm(false)
    setSaving(false)
  }

  function handleDelete(id: string) {
    if (confirm('Delete this announcement?')) send(`/api/admin/announcements/${id}`, 'DELETE')
  }

  return (
    <div className="p-4 lg:p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between gap-3 flex-wrap mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Announcements</h1>
          <p className="text-sm text-gray-500 mt-0.5">Notices shown to students on their Announcements page</p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/admin/announcements/urgent"
            className="px-4 py-2 border border-gray-300 bg-white text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 transition"
          >
            🚨 Urgent alerts
          </Link>
          <button
            onClick={openCreate}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition"
          >
            + New Announcement
          </button>
        </div>
      </div>

      {error && !showForm && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
          <button onClick={() => setError(null)} className="ml-2 underline">Dismiss</button>
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <CloseOnEscape onClose={() => setShowForm(false)} />
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h2 className="text-lg font-semibold text-gray-900">
                {editing ? 'Edit Announcement' : 'New Announcement'}
              </h2>
              <button onClick={() => setShowForm(false)} aria-label="Close" className="text-gray-400 hover:text-gray-600 text-2xl leading-none">&times;</button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <label className="block text-sm font-medium text-gray-700">
                Title <span className="text-red-500">*</span>
                <input
                  required
                  value={form.title}
                  onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
                  className={`${INPUT} mt-1 font-normal`}
                  placeholder="e.g. Holiday on 25th Dec"
                />
              </label>
              <label className="block text-sm font-medium text-gray-700">
                Message <span className="text-red-500">*</span>
                <textarea
                  required
                  rows={4}
                  value={form.body}
                  onChange={e => setForm(p => ({ ...p, body: e.target.value }))}
                  className={`${INPUT} mt-1 font-normal resize-none`}
                />
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block text-sm font-medium text-gray-700">
                  Show to
                  <select
                    value={form.target_batch_id}
                    onChange={e => setForm(p => ({ ...p, target_batch_id: e.target.value }))}
                    className={`${INPUT} mt-1 font-normal`}
                  >
                    <option value="">All students</option>
                    {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </label>
                <label className="block text-sm font-medium text-gray-700">
                  Expires at (optional)
                  <input
                    type="datetime-local"
                    value={form.expires_at}
                    onChange={e => setForm(p => ({ ...p, expires_at: e.target.value }))}
                    className={`${INPUT} mt-1 font-normal`}
                  />
                </label>
              </div>
              <div className="flex gap-6 text-sm text-gray-700">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={form.is_pinned}
                    onChange={e => setForm(p => ({ ...p, is_pinned: e.target.checked }))} />
                  Pin to top
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={form.is_draft}
                    onChange={e => setForm(p => ({ ...p, is_draft: e.target.checked }))} />
                  Save as draft (hidden from students)
                </label>
              </div>

              {error && <p className="text-sm text-red-600">{error}</p>}

              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowForm(false)}
                  className="px-4 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition">
                  Cancel
                </button>
                <button type="submit" disabled={saving}
                  className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition">
                  {saving ? 'Saving…' : editing ? 'Save changes' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => <div key={i} className="h-16 bg-gray-100 rounded-xl animate-pulse" />)}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <span className="text-5xl mb-4">📢</span>
          <p className="font-medium text-gray-600">No announcements yet</p>
          <p className="text-sm text-gray-400 mt-1">Create one to notify your students.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map(a => (
            <div key={a.id} className={`flex items-start gap-4 p-4 rounded-xl border border-gray-200 ${a.is_draft ? 'bg-gray-50' : 'bg-white shadow-sm'}`}>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap text-xs">
                  <span className="font-semibold text-gray-900 text-sm">{a.is_pinned && '📌 '}{a.title}</span>
                  <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                    {a.batches?.name ?? 'All students'}
                  </span>
                  {a.is_draft && <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">Draft</span>}
                  {a.expires_at && new Date(a.expires_at) < new Date() && (
                    <span className="px-2 py-0.5 rounded-full bg-orange-100 text-orange-600">Expired</span>
                  )}
                </div>
                {a.body && <p className="text-xs text-gray-500 mt-0.5 line-clamp-2 whitespace-pre-line">{a.body}</p>}
                <p className="text-xs text-gray-400 mt-1">
                  Created {new Date(a.created_at).toLocaleDateString('en-IN')}
                  {a.expires_at && ` · Expires ${new Date(a.expires_at).toLocaleString('en-IN')}`}
                </p>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                <button onClick={() => openEdit(a)} title="Edit" className="p-1.5 rounded-lg hover:bg-gray-100 transition text-sm">✏️</button>
                <button onClick={() => handleDelete(a.id)} title="Delete" className="p-1.5 rounded-lg hover:bg-red-50 transition text-sm">🗑️</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
