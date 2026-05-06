// app/dashboard/admin/announcements/page.tsx
'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type Announcement = {
  id: string
  title: string
  content: string | null
  is_pinned: boolean
  target_batch_id: string | null
  batch_name?: string | null
  created_at: string
}

type Batch = { id: string; name: string }

export default function AnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [batches, setBatches] = useState<Batch[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [showForm, setShowForm] = useState(false)

  const [form, setForm] = useState({
    title: '',
    content: '',
    target_batch_id: '',
    is_pinned: false,
  })

  useEffect(() => { loadData() }, [])

  async function loadData() {
    setLoading(true)
    const [{ data: bData }, { data: aData }] = await Promise.all([
      supabase.from('batches').select('id, name').order('name'),
      supabase
        .from('announcements')
        .select('id, title, content, is_pinned, target_batch_id, created_at, batches(name)')
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false }),
    ])
    setBatches(bData ?? [])
    setAnnouncements((aData ?? []).map((a: any) => ({
      ...a, batch_name: a.batches?.name ?? null,
    })))
    setLoading(false)
  }

  function setF(field: string, value: any) {
    setForm(prev => ({ ...prev, [field]: value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.title.trim()) { setMessage({ type: 'error', text: 'Title is required.' }); return }

    setSaving(true)
    setMessage(null)

    const { error } = await supabase.from('announcements').insert({
      title:           form.title.trim(),
      content:         form.content.trim() || null,
      target_batch_id: form.target_batch_id || null,
      is_pinned:       form.is_pinned,
    })

    if (error) {
      setMessage({ type: 'error', text: error.message })
    } else {
      setMessage({ type: 'success', text: 'Announcement posted.' })
      setForm({ title: '', content: '', target_batch_id: '', is_pinned: false })
      setShowForm(false)
      loadData()
    }
    setSaving(false)
    setTimeout(() => setMessage(null), 4000)
  }

  async function handleTogglePin(a: Announcement) {
    await supabase.from('announcements').update({ is_pinned: !a.is_pinned }).eq('id', a.id)
    setAnnouncements(prev =>
      prev.map(x => x.id === a.id ? { ...x, is_pinned: !x.is_pinned } : x)
        .sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned))
    )
  }

  async function handleDelete(a: Announcement) {
    if (!confirm(`Delete "${a.title}"?`)) return
    setDeleting(a.id)
    const { error } = await supabase.from('announcements').delete().eq('id', a.id)
    if (error) {
      setMessage({ type: 'error', text: error.message })
    } else {
      setAnnouncements(prev => prev.filter(x => x.id !== a.id))
    }
    setDeleting(null)
    setTimeout(() => setMessage(null), 4000)
  }

  return (
    <div className="space-y-5 max-w-4xl mx-auto">

      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Announcements</h1>
          <p className="text-sm text-gray-500 mt-0.5">Post notices to all students or specific batches</p>
        </div>
        <button onClick={() => setShowForm(v => !v)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 text-white
                           text-sm font-semibold rounded-lg hover:bg-blue-800 transition">
          {showForm ? '✕ Cancel' : '+ Post Announcement'}
        </button>
      </div>

      {/* Message */}
      {message && (
        <div className={`px-4 py-3 rounded-lg text-sm border ${
          message.type === 'success'
            ? 'bg-green-50 text-green-700 border-green-100'
            : 'bg-red-50 text-red-700 border-red-100'
        }`}>{message.text}</div>
      )}

      {/* ── Post Form ── */}
      {showForm && (
        <div className="bg-white border border-blue-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-800">New Announcement</h2>
          </div>
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
              <input type="text" value={form.title} onChange={e => setF('title', e.target.value)}
                     placeholder="e.g. Holiday Notice – Diwali 2024"
                     className={inputCls} required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Message</label>
              <textarea value={form.content} onChange={e => setF('content', e.target.value)}
                        rows={4} placeholder="Write the full notice here…"
                        className={inputCls} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Target</label>
                <select value={form.target_batch_id}
                        onChange={e => setF('target_batch_id', e.target.value)}
                        className={inputCls}>
                  <option value="">All students</option>
                  {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>
              <div className="flex items-end pb-1">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input type="checkbox" checked={form.is_pinned}
                         onChange={e => setF('is_pinned', e.target.checked)} />
                  📌 Pin this announcement
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-1">
              <button type="button" onClick={() => setShowForm(false)}
                      className="text-sm text-gray-500 hover:text-gray-700">
                Cancel
              </button>
              <button type="submit" disabled={saving}
                      className="px-5 py-2 bg-blue-700 text-white text-sm font-semibold
                                 rounded-lg hover:bg-blue-800 transition disabled:opacity-60
                                 flex items-center gap-2">
                {saving ? (
                  <>
                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10"
                              stroke="currentColor" strokeWidth="4"/>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"/>
                    </svg>
                    Posting…
                  </>
                ) : 'Post Announcement'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── List ── */}
      <div className="space-y-3">
        {loading ? (
          [...Array(3)].map((_, i) => (
            <div key={i} className="h-24 bg-white border border-gray-100 rounded-xl animate-pulse" />
          ))
        ) : announcements.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-xl py-16
                          flex flex-col items-center text-gray-400">
            <span className="text-4xl mb-3">📢</span>
            <p className="text-sm font-medium text-gray-500">No announcements yet</p>
            <p className="text-xs mt-1">Post your first notice above</p>
          </div>
        ) : (
          announcements.map(a => (
            <div key={a.id}
                 className={`bg-white border rounded-xl px-5 py-4 transition
                             ${a.is_pinned ? 'border-amber-200 bg-amber-50/30' : 'border-gray-200'}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    {a.is_pinned && <span className="text-sm">📌</span>}
                    <h3 className="text-sm font-semibold text-gray-900">{a.title}</h3>
                    {a.batch_name ? (
                      <span className="text-xs bg-purple-50 text-purple-700 border border-purple-100
                                       px-2 py-0.5 rounded-full">
                        {a.batch_name}
                      </span>
                    ) : (
                      <span className="text-xs bg-blue-50 text-blue-600 border border-blue-100
                                       px-2 py-0.5 rounded-full">
                        All students
                      </span>
                    )}
                  </div>
                  {a.content && (
                    <p className="text-sm text-gray-600 mt-1.5 whitespace-pre-line">{a.content}</p>
                  )}
                  <p className="text-xs text-gray-400 mt-2">
                    {new Date(a.created_at).toLocaleDateString('en-IN', {
                      day: 'numeric', month: 'short', year: 'numeric',
                      hour: '2-digit', minute: '2-digit',
                    })}
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button onClick={() => handleTogglePin(a)}
                          className={`text-xs font-medium px-2 py-1 rounded transition
                                      ${a.is_pinned
                                        ? 'text-amber-700 hover:bg-amber-100'
                                        : 'text-gray-500 hover:bg-gray-100'}`}>
                    {a.is_pinned ? 'Unpin' : 'Pin'}
                  </button>
                  <button onClick={() => handleDelete(a)} disabled={deleting === a.id}
                          className="text-xs text-red-500 hover:underline font-medium
                                     disabled:opacity-50">
                    {deleting === a.id ? '…' : 'Delete'}
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

const inputCls = `w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
                  focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent
                  transition bg-white`