// app/dashboard/admin/announcements/page.tsx
'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type Batch = { id: string; name: string }

type Announcement = {
  id: string
  title: string
  body: string | null
  priority: number
  target_role: string | null
  target_batch_id: string | null
  batch_name?: string | null
  is_marquee: boolean
  is_pinned: boolean
  is_draft: boolean
  attachment_url: string | null
  attachment_label: string | null
  publish_at: string | null
  expires_at: string | null
  created_at: string
  read_count?: number
}

type FormState = {
  title: string
  body: string
  target_role: string
  target_batch_id: string
  priority: number
  is_pinned: boolean
  is_marquee: boolean
  is_draft: boolean
  attachment_url: string
  attachment_label: string
  publish_at: string
  expires_at: string
}

const EMPTY_FORM: FormState = {
  title: '', body: '', target_role: 'all', target_batch_id: '',
  priority: 0, is_pinned: false, is_marquee: false, is_draft: false,
  attachment_url: '', attachment_label: '', publish_at: '', expires_at: '',
}

const inputCls = `w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
  focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent
  transition bg-white`

export default function AnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [batches, setBatches] = useState<Batch[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [tab, setTab] = useState<'all' | 'pinned' | 'drafts' | 'urgent' | 'expired'>('all')
  const [search, setSearch] = useState('')

  useEffect(() => { loadData() }, [])

  async function loadData() {
    setLoading(true)
    const [{ data: ann }, { data: bat }] = await Promise.all([
      supabase
        .from('announcements')
        .select('id,title,body,priority,target_role,target_batch_id,is_marquee,is_pinned,is_draft,attachment_url,attachment_label,publish_at,expires_at,created_at,batches(name)')
        .order('is_pinned', { ascending: false })
        .order('priority', { ascending: false })
        .order('created_at', { ascending: false }),
      supabase.from('batches').select('id,name').order('name'),
    ])

    // read counts
    const ids = (ann ?? []).map((a: any) => a.id)
    let readMap: Record<string, number> = {}
    if (ids.length > 0) {
      const { data: reads } = await supabase
        .from('announcement_reads')
        .select('announcement_id')
        .in('announcement_id', ids)
      ;(reads ?? []).forEach((r: any) => {
        readMap[r.announcement_id] = (readMap[r.announcement_id] ?? 0) + 1
      })
    }

    setAnnouncements(
      (ann ?? []).map((a: any) => ({
        ...a,
        batch_name: a.batches?.name ?? null,
        read_count: readMap[a.id] ?? 0,
      }))
    )
    setBatches(bat ?? [])
    setLoading(false)
  }

  function setF(field: keyof FormState, value: any) {
    setForm(prev => ({ ...prev, [field]: value }))
  }

  function openNew() {
    setEditingId(null)
    setForm(EMPTY_FORM)
    setShowForm(true)
  }

  function openEdit(a: Announcement) {
    setEditingId(a.id)
    setForm({
      title:            a.title,
      body:             a.body ?? '',
      target_role:      a.target_role ?? 'all',
      target_batch_id:  a.target_batch_id ?? '',
      priority:         a.priority,
      is_pinned:        a.is_pinned,
      is_marquee:       a.is_marquee,
      is_draft:         a.is_draft,
      attachment_url:   a.attachment_url ?? '',
      attachment_label: a.attachment_label ?? '',
      publish_at:       a.publish_at ? a.publish_at.slice(0, 16) : '',
      expires_at:       a.expires_at ? a.expires_at.slice(0, 16) : '',
    })
    setShowForm(true)
  }

  function cancelForm() {
    setShowForm(false)
    setEditingId(null)
    setForm(EMPTY_FORM)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.title.trim()) { setMessage({ type: 'error', text: 'Title is required.' }); return }

    setSaving(true)
    setMessage(null)

    const payload = {
      title:            form.title.trim(),
      body:             form.body.trim() || null,
      target_role:      form.target_batch_id ? null : (form.target_role || 'all'),
      target_batch_id:  form.target_batch_id || null,
      priority:         form.priority,
      is_pinned:        form.is_pinned,
      is_marquee:       form.is_marquee,
      is_draft:         form.is_draft,
      attachment_url:   form.attachment_url.trim() || null,
      attachment_label: form.attachment_label.trim() || null,
      publish_at:       form.publish_at || null,
      expires_at:       form.expires_at || null,
    }

    const { error } = editingId
      ? await supabase.from('announcements').update(payload).eq('id', editingId)
      : await supabase.from('announcements').insert(payload)

    if (error) {
      setMessage({ type: 'error', text: error.message })
    } else {
      setMessage({ type: 'success', text: editingId ? 'Announcement updated.' : 'Announcement posted.' })
      cancelForm()
      loadData()
    }
    setSaving(false)
    setTimeout(() => setMessage(null), 4000)
  }

  async function handleTogglePin(a: Announcement) {
    await supabase.from('announcements').update({ is_pinned: !a.is_pinned }).eq('id', a.id)
    setAnnouncements(prev =>
      prev.map(x => x.id === a.id ? { ...x, is_pinned: !x.is_pinned } : x)
    )
  }

  async function handleToggleDraft(a: Announcement) {
    await supabase.from('announcements').update({ is_draft: !a.is_draft }).eq('id', a.id)
    setAnnouncements(prev =>
      prev.map(x => x.id === a.id ? { ...x, is_draft: !x.is_draft } : x)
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

  async function handleDuplicate(a: Announcement) {
    const { error } = await supabase.from('announcements').insert({
      title:            `[Copy] ${a.title}`,
      body:             a.body,
      target_role:      a.target_role,
      target_batch_id:  a.target_batch_id,
      priority:         a.priority,
      is_pinned:        false,
      is_marquee:       false,
      is_draft:         true,
      attachment_url:   a.attachment_url,
      attachment_label: a.attachment_label,
      publish_at:       null,
      expires_at:       null,
    })
    if (!error) { loadData(); setMessage({ type: 'success', text: 'Duplicated as draft.' }) }
    setTimeout(() => setMessage(null), 3000)
  }

  const now = new Date()
  const filtered = announcements.filter(a => {
    if (search && !a.title.toLowerCase().includes(search.toLowerCase()) &&
        !(a.body ?? '').toLowerCase().includes(search.toLowerCase())) return false
    if (tab === 'pinned')  return a.is_pinned
    if (tab === 'drafts')  return a.is_draft
    if (tab === 'urgent')  return a.priority === 2
    if (tab === 'expired') return a.expires_at ? new Date(a.expires_at) < now : false
    return true
  })

  const roleLabel = (a: Announcement) => {
    if (a.target_batch_id && a.batch_name)
      return { label: a.batch_name, cls: 'bg-violet-50 text-violet-700 border-violet-100' }
    const role = a.target_role
    if (!role || role === 'all')  return { label: 'All',      cls: 'bg-blue-50 text-blue-600 border-blue-100' }
    if (role === 'student')       return { label: 'Students', cls: 'bg-purple-50 text-purple-700 border-purple-100' }
    if (role === 'admin')         return { label: 'Admins',   cls: 'bg-orange-50 text-orange-700 border-orange-100' }
    return { label: role, cls: 'bg-gray-50 text-gray-600 border-gray-100' }
  }

  const tabs: { key: typeof tab; label: string }[] = [
    { key: 'all',     label: 'All' },
    { key: 'pinned',  label: '📌 Pinned' },
    { key: 'urgent',  label: '🔴 Urgent' },
    { key: 'drafts',  label: '📝 Drafts' },
    { key: 'expired', label: '⏰ Expired' },
  ]

  return (
    <div className="space-y-5 max-w-4xl mx-auto">

      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Announcements</h1>
          <p className="text-sm text-gray-500 mt-0.5">Post notices to students by role or batch</p>
        </div>
        <button onClick={openNew}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 text-white
                           text-sm font-semibold rounded-lg hover:bg-blue-800 transition">
          + Post Announcement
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

      {/* ── Form ── */}
      {showForm && (
        <div className="bg-white border border-blue-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-800">
              {editingId ? 'Edit Announcement' : 'New Announcement'}
            </h2>
            <button onClick={cancelForm} className="text-gray-400 hover:text-gray-600 text-lg leading-none">✕</button>
          </div>
          <form onSubmit={handleSubmit} className="p-6 space-y-4">

            {/* Title */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
              <input type="text" value={form.title} onChange={e => setF('title', e.target.value)}
                     placeholder="e.g. Holiday Notice – Diwali 2025"
                     className={inputCls} required />
            </div>

            {/* Body */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Message</label>
              <textarea value={form.body} onChange={e => setF('body', e.target.value)}
                        rows={4} placeholder="Write the full notice here…"
                        className={inputCls} />
            </div>

            {/* Targeting */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Target Audience</label>
                <select value={form.target_role} onChange={e => { setF('target_role', e.target.value); setF('target_batch_id', '') }}
                        className={inputCls}>
                  <option value="all">All (Students + Admins)</option>
                  <option value="student">Students only</option>
                  <option value="admin">Admins only</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Specific Batch <span className="text-gray-400 font-normal">(overrides audience)</span>
                </label>
                <select value={form.target_batch_id} onChange={e => setF('target_batch_id', e.target.value)}
                        className={inputCls}>
                  <option value="">— No specific batch —</option>
                  {batches.map(b => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Priority */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Priority</label>
                <select value={form.priority} onChange={e => setF('priority', Number(e.target.value))}
                        className={inputCls}>
                  <option value={0}>Normal</option>
                  <option value={1}>Important</option>
                  <option value={2}>Urgent</option>
                </select>
              </div>
            </div>

            {/* Schedule */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Publish At (optional)</label>
                <input type="datetime-local" value={form.publish_at}
                       onChange={e => setF('publish_at', e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Expires At (optional)</label>
                <input type="datetime-local" value={form.expires_at}
                       onChange={e => setF('expires_at', e.target.value)} className={inputCls} />
              </div>
            </div>

            {/* Attachment */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Attachment URL (optional)</label>
                <input type="url" value={form.attachment_url}
                       onChange={e => setF('attachment_url', e.target.value)}
                       placeholder="https://…" className={inputCls} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Attachment Button Label</label>
                <input type="text" value={form.attachment_label}
                       onChange={e => setF('attachment_label', e.target.value)}
                       placeholder="e.g. Download Timetable" className={inputCls} />
              </div>
            </div>

            {/* Toggles */}
            <div className="flex items-center gap-6 flex-wrap">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" checked={form.is_pinned} onChange={e => setF('is_pinned', e.target.checked)} />
                📌 Pin
              </label>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" checked={form.is_marquee} onChange={e => setF('is_marquee', e.target.checked)} />
                📣 Marquee ticker
              </label>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" checked={form.is_draft} onChange={e => setF('is_draft', e.target.checked)} />
                📝 Save as Draft
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-1">
              <button type="button" onClick={cancelForm}
                      className="text-sm text-gray-500 hover:text-gray-700">Cancel</button>
              <button type="submit" disabled={saving}
                      className="px-5 py-2 bg-blue-700 text-white text-sm font-semibold
                                 rounded-lg hover:bg-blue-800 transition disabled:opacity-60
                                 flex items-center gap-2">
                {saving ? (
                  <><svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"/>
                  </svg>Saving…</>
                ) : editingId ? 'Update Announcement' : 'Post Announcement'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── Filter Bar ── */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex gap-1 flex-wrap">
          {tabs.map(t => (
            <button key={t.key} onClick={() => setTab(t.key)}
                    className={`text-xs px-3 py-1.5 rounded-full font-medium border transition ${
                      tab === t.key
                        ? 'bg-blue-700 text-white border-blue-700'
                        : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
                    }`}>
              {t.label}
            </button>
          ))}
        </div>
        <input value={search} onChange={e => setSearch(e.target.value)}
               placeholder="Search announcements…"
               className="flex-1 px-3 py-1.5 text-sm border border-gray-200 rounded-lg
                          focus:outline-none focus:ring-2 focus:ring-blue-400 bg-white" />
      </div>

      {/* ── List ── */}
      <div className="space-y-3">
        {loading ? (
          [...Array(3)].map((_, i) => (
            <div key={i} className="h-24 bg-white border border-gray-100 rounded-xl animate-pulse" />
          ))
        ) : filtered.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-xl py-16
                          flex flex-col items-center text-gray-400">
            <span className="text-4xl mb-3">📢</span>
            <p className="text-sm font-medium text-gray-500">No announcements found</p>
          </div>
        ) : (
          filtered.map(a => {
            const rl = roleLabel(a)
            const isExpired = a.expires_at ? new Date(a.expires_at) < now : false
            const borderCls = a.priority === 2
              ? 'border-red-200 bg-red-50/20'
              : a.priority === 1
              ? 'border-orange-200 bg-orange-50/10'
              : a.is_pinned
              ? 'border-amber-200 bg-amber-50/30'
              : 'border-gray-200'

            return (
              <div key={a.id} className={`bg-white border rounded-xl px-5 py-4 transition ${borderCls} ${
                isExpired ? 'opacity-60' : ''
              } ${a.is_draft ? 'border-dashed' : ''}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {a.is_pinned  && <span className="text-sm">📌</span>}
                      {a.is_marquee && <span className="text-sm">📣</span>}
                      {a.is_draft   && (
                        <span className="text-xs bg-gray-100 text-gray-500 border border-gray-200
                                         px-2 py-0.5 rounded-full font-medium">Draft</span>
                      )}
                      <h3 className="text-sm font-semibold text-gray-900">{a.title}</h3>
                      <span className={`text-xs border px-2 py-0.5 rounded-full ${rl.cls}`}>{rl.label}</span>
                      {a.priority === 2 && (
                        <span className="text-xs bg-red-50 text-red-600 border border-red-100
                                         px-2 py-0.5 rounded-full font-medium">Urgent</span>
                      )}
                      {a.priority === 1 && (
                        <span className="text-xs bg-orange-50 text-orange-600 border border-orange-100
                                         px-2 py-0.5 rounded-full font-medium">Important</span>
                      )}
                      {isExpired && (
                        <span className="text-xs bg-gray-100 text-gray-500 border border-gray-200
                                         px-2 py-0.5 rounded-full">Expired</span>
                      )}
                    </div>

                    {a.body && (
                      <p className="text-sm text-gray-600 mt-1.5 whitespace-pre-line line-clamp-2">{a.body}</p>
                    )}

                    {a.attachment_url && (
                      <a href={a.attachment_url} target="_blank" rel="noopener noreferrer"
                         className="inline-flex items-center gap-1.5 mt-2 text-xs text-blue-600
                                    hover:underline font-medium">
                        📎 {a.attachment_label || 'Attachment'}
                      </a>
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
                      {(a.read_count ?? 0) > 0 && (
                        <p className="text-xs text-teal-600 font-medium">👁 {a.read_count} read</p>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1 flex-shrink-0 flex-wrap justify-end">
                    <button onClick={() => openEdit(a)}
                            className="text-xs text-blue-600 hover:bg-blue-50 px-2 py-1 rounded transition font-medium">
                      Edit
                    </button>
                    <button onClick={() => handleTogglePin(a)}
                            className={`text-xs font-medium px-2 py-1 rounded transition ${
                              a.is_pinned ? 'text-amber-700 hover:bg-amber-100' : 'text-gray-500 hover:bg-gray-100'
                            }`}>
                      {a.is_pinned ? 'Unpin' : 'Pin'}
                    </button>
                    <button onClick={() => handleToggleDraft(a)}
                            className="text-xs text-gray-500 hover:bg-gray-100 px-2 py-1 rounded transition font-medium">
                      {a.is_draft ? 'Publish' : 'Draft'}
                    </button>
                    <button onClick={() => handleDuplicate(a)}
                            className="text-xs text-gray-500 hover:bg-gray-100 px-2 py-1 rounded transition font-medium">
                      Copy
                    </button>
                    <button onClick={() => handleDelete(a)} disabled={deleting === a.id}
                            className="text-xs text-red-500 hover:bg-red-50 px-2 py-1 rounded
                                       transition font-medium disabled:opacity-50">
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
