'use client'

import { useEffect, useState } from 'react'
import { useGlobalConfig } from '@/context/GlobalConfigContext'
import CloseOnEscape from '@/components/ui/CloseOnEscape'

type Announcement = {
  id: string
  title: string
  body: string
  severity: 'info' | 'warning' | 'critical'
  target: 'public' | 'students' | 'all'
  is_active: boolean
  is_dismissible: boolean
  expires_at: string | null
  created_at: string
}

const SEVERITY_LABELS = { info: '📢 Info', warning: '⚠️ Warning', critical: '🚨 Critical' }
const TARGET_LABELS   = { public: '🌐 Public', students: '🎓 Students', all: '👥 Everyone' }

const SEVERITY_BADGE = {
  info:     'bg-blue-100 text-blue-700',
  warning:  'bg-amber-100 text-amber-700',
  critical: 'bg-red-100 text-red-700',
}
const TARGET_BADGE = {
  public:   'bg-purple-100 text-purple-700',
  students: 'bg-green-100 text-green-700',
  all:      'bg-gray-100 text-gray-700',
}

const EMPTY: Omit<Announcement, 'id' | 'created_at'> = {
  title: '', body: '', severity: 'info', target: 'all',
  is_active: true, is_dismissible: true, expires_at: null,
}

export default function AnnouncementsPage() {
  const { config } = useGlobalConfig()
  const accent = config?.primary_color ?? '#01696f'

  const [list, setList]         = useState<Announcement[]>([])
  const [loading, setLoading]   = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing]   = useState<Announcement | null>(null)
  const [form, setForm]         = useState({ ...EMPTY })
  const [saving, setSaving]     = useState(false)
  const [error, setError]       = useState('')
  const [deleteId, setDeleteId] = useState<string | null>(null)

  async function fetchAll() {
    setLoading(true)
    const res  = await fetch('/api/admin/urgent-announcements')
    const json = await res.json()
    setList(json.announcements ?? [])
    setLoading(false)
  }

  useEffect(() => { fetchAll() }, [])

  function openCreate() {
    setEditing(null)
    setForm({ ...EMPTY })
    setError('')
    setShowForm(true)
  }

  function openEdit(a: Announcement) {
    setEditing(a)
    setForm({
      title: a.title, body: a.body, severity: a.severity,
      target: a.target, is_active: a.is_active,
      is_dismissible: a.is_dismissible,
      expires_at: a.expires_at ? a.expires_at.substring(0, 16) : null,
    })
    setError('')
    setShowForm(true)
  }

  async function handleSave() {
    if (!form.title.trim()) { setError('Title is required'); return }
    if (!form.body.trim()) { setError('Message is required'); return }
    setSaving(true); setError('')
    const payload = {
      ...form,
      expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null,
    }
    let res: Response
    if (editing) {
      res = await fetch(`/api/admin/urgent-announcements/${editing.id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
    } else {
      res = await fetch('/api/admin/urgent-announcements', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
    }
    const json = await res.json()
    if (!res.ok) { setError(json.error ?? 'Failed to save'); setSaving(false); return }
    setSaving(false)
    setShowForm(false)
    fetchAll()
  }

  async function toggleActive(a: Announcement) {
    await fetch(`/api/admin/urgent-announcements/${a.id}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: !a.is_active }),
    })
    fetchAll()
  }

  async function handleDelete() {
    if (!deleteId) return
    await fetch(`/api/admin/urgent-announcements/${deleteId}`, { method: 'DELETE' })
    setDeleteId(null)
    fetchAll()
  }

  const active   = list.filter(a => a.is_active)
  const inactive = list.filter(a => !a.is_active)

  return (
    <div className="max-w-4xl mx-auto">

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Announcements</h1>
          <p className="text-sm text-gray-500 mt-0.5">Manage banners shown on public site and student portal</p>
        </div>
        <button onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white rounded-xl transition hover:opacity-90 active:scale-95"
          style={{ backgroundColor: accent }}>
          <span className="text-base">📢</span> New Announcement
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        {[{ label: 'Total', value: list.length, icon: '📊' },
          { label: 'Active', value: active.length, icon: '🟢' },
          { label: 'Inactive', value: inactive.length, icon: '⚫' },
        ].map(s => (
          <div key={s.label} className="bg-white border border-gray-200 rounded-xl p-4 flex items-center gap-3">
            <span className="text-2xl">{s.icon}</span>
            <div>
              <p className="text-xl font-bold text-gray-900">{s.value}</p>
              <p className="text-xs text-gray-500">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-8 h-8 border-2 border-t-transparent rounded-full animate-spin"
               style={{ borderColor: accent, borderTopColor: 'transparent' }} />
        </div>
      ) : list.length === 0 ? (
        <div className="text-center py-16 bg-white border border-gray-200 rounded-2xl">
          <span className="text-4xl">📢</span>
          <h3 className="text-base font-semibold text-gray-900 mt-3 mb-1">No announcements yet</h3>
          <p className="text-sm text-gray-500 mb-4">Create one to display an urgent banner on your site or student portal.</p>
          <button onClick={openCreate}
            className="px-4 py-2 text-sm font-semibold text-white rounded-xl transition hover:opacity-90"
            style={{ backgroundColor: accent }}>
            Create First Announcement
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {list.map(a => (
            <div key={a.id}
              className={`bg-white border rounded-xl p-4 flex items-start gap-4 transition ${
                a.is_active ? 'border-gray-200' : 'border-gray-100 opacity-60'
              }`}>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${SEVERITY_BADGE[a.severity]}`}>
                    {SEVERITY_LABELS[a.severity]}
                  </span>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${TARGET_BADGE[a.target]}`}>
                    {TARGET_LABELS[a.target]}
                  </span>
                  {a.is_dismissible && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-500 font-medium">
                      Dismissible
                    </span>
                  )}
                  {a.expires_at && (
                    <span className="text-xs text-gray-400">
                      Expires {new Date(a.expires_at).toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' })}
                    </span>
                  )}
                </div>
                <p className="text-sm font-semibold text-gray-900">{a.title}</p>
                {a.body && <p className="text-sm text-gray-500 mt-0.5 line-clamp-2">{a.body}</p>}
                <p className="text-xs text-gray-400 mt-1">
                  Created {new Date(a.created_at).toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' })}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                {/* Toggle active */}
                <button onClick={() => toggleActive(a)}
                  className={`relative w-10 h-5 rounded-full transition-colors ${
                    a.is_active ? 'bg-green-500' : 'bg-gray-300'
                  }`}
                  title={a.is_active ? 'Deactivate' : 'Activate'}>
                  <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${
                    a.is_active ? 'translate-x-5' : 'translate-x-0'
                  }`} />
                </button>
                <button onClick={() => openEdit(a)}
                  className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                  title="Edit">✏️</button>
                <button onClick={() => setDeleteId(a.id)}
                  className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                  title="Delete">🗑️</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <CloseOnEscape onClose={() => setShowForm(false)} />
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg">
            <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-gray-900">
                {editing ? 'Edit Announcement' : 'New Announcement'}
              </h2>
              <button onClick={() => setShowForm(false)} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">×</button>
            </div>
            <div className="px-6 py-5 space-y-4">
              {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>}

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Title *</label>
                <input type="text" value={form.title}
                  onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                  placeholder="e.g. Holiday on 26th January"
                  className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-offset-1"
                  style={{ ['--tw-ring-color' as string]: accent }} />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Message *</label>
                <textarea value={form.body}
                  onChange={e => setForm(f => ({ ...f, body: e.target.value }))}
                  placeholder="Details..."
                  rows={3}
                  className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-offset-1 resize-none" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Severity</label>
                  <select value={form.severity}
                    onChange={e => setForm(f => ({ ...f, severity: e.target.value as typeof form.severity }))}
                    className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none">
                    <option value="info">📢 Info</option>
                    <option value="warning">⚠️ Warning</option>
                    <option value="critical">🚨 Critical</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Show To</label>
                  <select value={form.target}
                    onChange={e => setForm(f => ({ ...f, target: e.target.value as typeof form.target }))}
                    className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none">
                    <option value="all">👥 Everyone</option>
                    <option value="public">🌐 Public only</option>
                    <option value="students">🎓 Students only</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Expires At (optional)</label>
                <input type="datetime-local" value={form.expires_at ?? ''}
                  onChange={e => setForm(f => ({ ...f, expires_at: e.target.value || null }))}
                  className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none" />
              </div>

              <div className="flex items-center gap-6">
                <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                  <input type="checkbox" checked={form.is_active}
                    onChange={e => setForm(f => ({ ...f, is_active: e.target.checked }))}
                    className="w-4 h-4 rounded" />
                  Active
                </label>
                <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                  <input type="checkbox" checked={form.is_dismissible}
                    onChange={e => setForm(f => ({ ...f, is_dismissible: e.target.checked }))}
                    className="w-4 h-4 rounded" />
                  Dismissible by users
                </label>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-3">
              <button onClick={() => setShowForm(false)}
                className="px-4 py-2 text-sm font-medium text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 transition">
                Cancel
              </button>
              <button onClick={handleSave} disabled={saving}
                className="px-5 py-2 text-sm font-semibold text-white rounded-xl transition hover:opacity-90 disabled:opacity-60"
                style={{ backgroundColor: accent }}>
                {saving ? 'Saving…' : (editing ? 'Save Changes' : 'Create Announcement')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {deleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <CloseOnEscape onClose={() => setDeleteId(null)} />
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 text-center">
            <span className="text-4xl">🗑️</span>
            <h2 className="text-base font-bold text-gray-900 mt-3 mb-1">Delete Announcement?</h2>
            <p className="text-sm text-gray-500 mb-5">This action cannot be undone.</p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteId(null)}
                className="flex-1 py-2.5 text-sm font-medium text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 transition">
                Cancel
              </button>
              <button onClick={handleDelete}
                className="flex-1 py-2.5 text-sm font-semibold text-white bg-red-500 rounded-xl hover:bg-red-600 transition">
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
