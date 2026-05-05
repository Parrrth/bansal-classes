// app/dashboard/admin/announcements/page.tsx
'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type Announcement = {
  id: string
  title: string
  body: string
  audience: 'ALL' | 'ADMIN' | 'STUDENT'
  created_at: string
  is_pinned: boolean
}

const emptyForm = { title: '', body: '', audience: 'ALL' as Announcement['audience'], is_pinned: false }

export default function AnnouncementsPage() {
  const [items, setItems] = useState<Announcement[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [editId, setEditId] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    const { data } = await supabase
      .from('announcements')
      .select('*')
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false })
    setItems(data ?? [])
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  function openCreate() {
    setEditId(null)
    setForm(emptyForm)
    setError('')
    setShowForm(true)
  }

  function openEdit(a: Announcement) {
    setEditId(a.id)
    setForm({ title: a.title, body: a.body, audience: a.audience, is_pinned: a.is_pinned })
    setError('')
    setShowForm(true)
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!form.title.trim()) { setError('Title is required.'); return }
    if (!form.body.trim()) { setError('Message body is required.'); return }
    setSaving(true)
    setError('')

    const payload = {
      title: form.title.trim(),
      body: form.body.trim(),
      audience: form.audience,
      is_pinned: form.is_pinned,
    }

    if (editId) {
      await supabase.from('announcements').update(payload).eq('id', editId)
    } else {
      await supabase.from('announcements').insert(payload)
    }

    setSaving(false)
    setShowForm(false)
    load()
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this announcement?')) return
    await supabase.from('announcements').delete().eq('id', id)
    load()
  }

  async function togglePin(a: Announcement) {
    await supabase.from('announcements')
      .update({ is_pinned: !a.is_pinned }).eq('id', a.id)
    load()
  }

  const audienceBadge = (audience: string) => {
    if (audience === 'STUDENT') return 'bg-blue-50 text-blue-700'
    if (audience === 'ADMIN') return 'bg-purple-50 text-purple-700'
    return 'bg-gray-100 text-gray-600'
  }

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Announcements</h1>
          <p className="text-sm text-gray-500 mt-0.5">Notices visible to students and staff</p>
        </div>
        <button
          onClick={openCreate}
          className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white
                     text-sm font-semibold rounded-lg transition"
        >
          + New Announcement
        </button>
      </div>

      {/* Form */}
      {showForm && (
        <div className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-gray-900">
            {editId ? 'Edit Announcement' : 'New Announcement'}
          </h2>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-gray-700">Title *</label>
              <input
                type="text"
                value={form.title}
                onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
                placeholder="e.g. Holiday Notice — 15 Aug"
                className={inputCls}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-gray-700">Message *</label>
              <textarea
                rows={4}
                value={form.body}
                onChange={e => setForm(p => ({ ...p, body: e.target.value }))}
                placeholder="Full announcement text…"
                className={`${inputCls} resize-none`}
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-gray-700">Audience</label>
                <select
                  value={form.audience}
                  onChange={e => setForm(p => ({ ...p, audience: e.target.value as Announcement['audience'] }))}
                  className={inputCls}
                >
                  <option value="ALL">Everyone (Students + Staff)</option>
                  <option value="STUDENT">Students only</option>
                  <option value="ADMIN">Admin / Staff only</option>
                </select>
              </div>
              <div className="flex items-end pb-0.5">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_pinned}
                    onChange={e => setForm(p => ({ ...p, is_pinned: e.target.checked }))}
                    className="h-4 w-4 rounded border-gray-300 text-blue-600"
                  />
                  <span className="text-sm text-gray-700">Pin to top</span>
                </label>
              </div>
            </div>
            {error && (
              <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{error}</p>
            )}
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setShowForm(false)}
                      className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg transition">
                Cancel
              </button>
              <button type="submit" disabled={saving}
                      className="px-5 py-2 bg-blue-700 hover:bg-blue-800 text-white
                                 text-sm font-semibold rounded-lg transition disabled:opacity-60">
                {saving ? 'Saving…' : editId ? 'Update' : 'Post Announcement'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* List */}
      {loading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-24 bg-gray-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center
                        bg-white border border-gray-200 rounded-xl">
          <span className="text-3xl mb-3">📢</span>
          <p className="text-gray-500">No announcements yet.</p>
          <button onClick={openCreate} className="mt-3 text-sm text-blue-600 hover:underline">
            Post your first announcement →
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map(a => (
            <div key={a.id}
                 className={`bg-white border rounded-xl p-5 space-y-2
                   ${a.is_pinned ? 'border-amber-200' : 'border-gray-200'}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2 flex-wrap">
                  {a.is_pinned && <span className="text-amber-500 text-sm">📌</span>}
                  <h3 className="font-semibold text-gray-900 text-sm">{a.title}</h3>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${audienceBadge(a.audience)}`}>
                    {a.audience === 'ALL' ? 'Everyone' : a.audience === 'STUDENT' ? 'Students' : 'Admin'}
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button onClick={() => togglePin(a)}
                          className="text-xs text-amber-600 hover:underline">
                    {a.is_pinned ? 'Unpin' : 'Pin'}
                  </button>
                  <button onClick={() => openEdit(a)}
                          className="text-xs text-blue-600 hover:underline">Edit</button>
                  <button onClick={() => handleDelete(a.id)}
                          className="text-xs text-red-500 hover:underline">Delete</button>
                </div>
              </div>
              <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-wrap">{a.body}</p>
              <p className="text-xs text-gray-400">
                {new Date(a.created_at).toLocaleString('en-IN')}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

const inputCls = `w-full px-3 py-2 border border-gray-200 rounded-lg text-sm
  focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white transition`