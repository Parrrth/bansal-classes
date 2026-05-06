// app/dashboard/admin/announcements/page.tsx
'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type Announcement = {
  id: string
  title: string
  body: string | null
  priority: number
  target_role: string | null
  is_marquee: boolean
  is_pinned: boolean
  publish_at: string | null
  expires_at: string | null
  created_at: string
}

export default function AnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [showForm, setShowForm] = useState(false)

  const [form, setForm] = useState({
    title: '',
    body: '',
    target_role: 'all',
    priority: 0,
    is_pinned: false,
    is_marquee: false,
    publish_at: '',
    expires_at: '',
  })

  useEffect(() => { loadData() }, [])

  async function loadData() {
    setLoading(true)
    const { data } = await supabase
      .from('announcements')
      .select('id, title, body, priority, target_role, is_marquee, is_pinned, publish_at, expires_at, created_at')
      .order('is_pinned', { ascending: false })
      .order('priority', { ascending: false })
      .order('created_at', { ascending: false })
    setAnnouncements(data ?? [])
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
      title:       form.title.trim(),
      body:        form.body.trim() || null,
      target_role: form.target_role || 'all',
      priority:    form.priority,
      is_pinned:   form.is_pinned,
      is_marquee:  form.is_marquee,
      publish_at:  form.publish_at || null,
      expires_at:  form.expires_at || null,
    })

    if (error) {
      setMessage({ type: 'error', text: error.message })
    } else {
      setMessage({ type: 'success', text: 'Announcement posted.' })
      setForm({ title: '', body: '', target_role: 'all', priority: 0, is_pinned: false, is_marquee: false, publish_at: '', expires_at: '' })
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

  const roleLabel = (role: string | null) => {
    if (!role || role === 'all') return { label: 'All', cls: 'bg-blue-50 text-blue-600 border-blue-100' }
    if (role === 'student') return { label: 'Students', cls: 'bg-purple-50 text-purple-700 border-purple-100' }
    if (role === 'admin') return { label: 'Admins', cls: 'bg-orange-50 text-orange-700 border-orange-100' }
    return { label: role, cls: 'bg-gray-50 text-gray-600 border-gray-100' }
  }

  return (
    <div className="space-y-5 max-w-4xl mx-auto">

      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Announcements</h1>
          <p className="text-sm text-gray-500 mt-0.5">Post notices to all students or by role</p>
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
              <textarea value={form.body} onChange={e => setF('body', e.target.value)}
                        rows={4} placeholder="Write the full notice here…"
                        className={inputCls} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Target Audience</label>
                <select value={form.target_role}
                        onChange={e => setF('target_role', e.target.value)}
                        className={inputCls}>
                  <option value="all">All (Students + Admins)</option>
                  <option value="student">Students only</option>
                  <option value="admin">Admins only</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Priority</label>
                <select value={form.priority}
                        onChange={e => setF('priority', Number(e.target.value))}
                        className={inputCls}>
                  <option value={0}>Normal</option>
                  <option value={1}>Important</option>
                  <option value={2}>Urgent</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Publish At (optional)</label>
                <input type="datetime-local" value={form.publish_at}
                       onChange={e => setF('publish_at', e.target.value)}
                       className={inputCls} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Expires At (optional)</label>
                <input type="datetime-local" value={form.expires_at}
                       onChange={e => setF('expires_at', e.target.value)}
                       className={inputCls} />
              </div>
            </div>
            <div className="flex items-center gap-6">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" checked={form.is_pinned}
                       onChange={e => setF('is_pinned', e.target.checked)} />
                📌 Pin this announcement
              </label>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" checked={form.is_marquee}
                       onChange={e => setF('is_marquee', e.target.checked)} />
                📣 Show as marquee ticker
              </label>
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
          announcements.map(a => {
            const rl = roleLabel(a.target_role)
            return (
              <div key={a.id}
                   className={`bg-white border rounded-xl px-5 py-4 transition
                               ${a.is_pinned ? 'border-amber-200 bg-amber-50/30' : 'border-gray-200'}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {a.is_pinned && <span className="text-sm">📌</span>}
                      {a.is_marquee && <span className="text-sm">📣</span>}
                      <h3 className="text-sm font-semibold text-gray-900">{a.title}</h3>
                      <span className={`text-xs border px-2 py-0.5 rounded-full ${rl.cls}`}>
                        {rl.label}
                      </span>
                      {a.priority === 2 && (
                        <span className="text-xs bg-red-50 text-red-600 border border-red-100 px-2 py-0.5 rounded-full font-medium">
                          Urgent
                        </span>
                      )}
                      {a.priority === 1 && (
                        <span className="text-xs bg-orange-50 text-orange-600 border border-orange-100 px-2 py-0.5 rounded-full font-medium">
                          Important
                        </span>
                      )}
                    </div>
                    {a.body && (
                      <p className="text-sm text-gray-600 mt-1.5 whitespace-pre-line">{a.body}</p>
                    )}
                    <div className="flex items-center gap-3 mt-2 flex-wrap">
                      <p className="text-xs text-gray-400">
                        {new Date(a.created_at).toLocaleDateString('en-IN', {
                          day: 'numeric', month: 'short', year: 'numeric',
                          hour: '2-digit', minute: '2-digit',
                        })}
                      </p>
                      {a.expires_at && (
                        <p className="text-xs text-gray-400">
                          Expires: {new Date(a.expires_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                        </p>
                      )}
                    </div>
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
            )
          })
        )}
      </div>
    </div>
  )
}

const inputCls = `w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
                  focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent
                  transition bg-white`