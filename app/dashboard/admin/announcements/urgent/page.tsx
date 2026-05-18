'use client'

import { useEffect, useState, useTransition } from 'react'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

type Severity = 'info' | 'warning' | 'critical'
type Target   = 'all' | 'public' | 'students'

interface UrgentAnnouncement {
  id: string
  title: string
  body: string
  severity: Severity
  target: Target
  is_active: boolean
  is_dismissible: boolean
  expires_at: string | null
  created_at: string
}

const SEV = {
  info: {
    label: 'Info',     icon: '📢',
    bg: 'bg-blue-50',   border: 'border-blue-300',   text: 'text-blue-900',
    badge: 'bg-blue-100 text-blue-700',   dot: 'bg-blue-500',
  },
  warning: {
    label: 'Warning',  icon: '⚠️',
    bg: 'bg-amber-50',  border: 'border-amber-300',  text: 'text-amber-900',
    badge: 'bg-amber-100 text-amber-700',  dot: 'bg-amber-500',
  },
  critical: {
    label: 'Critical', icon: '🚨',
    bg: 'bg-red-50',    border: 'border-red-300',    text: 'text-red-900',
    badge: 'bg-red-100 text-red-700',      dot: 'bg-red-500',
  },
}

const TARGET_LABELS: Record<Target, string> = {
  all:      '🌐 Everyone (Public + Students)',
  public:   '🏠 Public Site Visitors Only',
  students: '🎓 Logged-in Students Only',
}

const EMPTY_FORM = {
  title: '',
  body: '',
  severity: 'info' as Severity,
  target: 'all' as Target,
  is_active: true,
  is_dismissible: true,
  expires_at: '',
}

export default function UrgentAnnouncementsPage() {
  const { config } = useGlobalConfig()
  const accent = config?.secondary_color ?? '#059669'

  const [items, setItems]       = useState<UrgentAnnouncement[]>([])
  const [loading, setLoading]   = useState(true)
  const [form, setForm]         = useState(EMPTY_FORM)
  const [editId, setEditId]     = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [saving, startSave]     = useTransition()
  const [error, setError]       = useState('')
  const [success, setSuccess]   = useState('')

  async function load() {
    setLoading(true)
    const r = await fetch('/api/admin/urgent-announcements')
    const j = await r.json()
    setItems(j.announcements ?? [])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  function flash(msg: string, isError = false) {
    if (isError) { setError(msg); setTimeout(() => setError(''), 4000) }
    else         { setSuccess(msg); setTimeout(() => setSuccess(''), 3000) }
  }

  function openCreate() {
    setForm(EMPTY_FORM)
    setEditId(null)
    setShowForm(true)
    setError('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function openEdit(a: UrgentAnnouncement) {
    setForm({
      title: a.title,
      body: a.body,
      severity: a.severity,
      target: a.target,
      is_active: a.is_active,
      is_dismissible: a.is_dismissible,
      expires_at: a.expires_at ? a.expires_at.slice(0, 16) : '',
    })
    setEditId(a.id)
    setShowForm(true)
    setError('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!form.title.trim()) { setError('Title is required.'); return }
    if (!form.body.trim())  { setError('Message body is required.'); return }

    startSave(async () => {
      const payload = {
        ...form,
        expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null,
      }
      const url    = editId ? `/api/admin/urgent-announcements/${editId}` : '/api/admin/urgent-announcements'
      const method = editId ? 'PATCH' : 'POST'
      const r = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!r.ok) { flash((await r.json()).error ?? 'Failed to save.', true); return }
      flash(editId ? 'Banner updated.' : 'Banner published!')
      setShowForm(false)
      load()
    })
  }

  async function toggleActive(a: UrgentAnnouncement) {
    const r = await fetch(`/api/admin/urgent-announcements/${a.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: !a.is_active }),
    })
    if (!r.ok) { flash('Failed to update.', true); return }
    flash(a.is_active ? 'Banner deactivated.' : 'Banner activated!')
    load()
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this announcement permanently?')) return
    const r = await fetch(`/api/admin/urgent-announcements/${id}`, { method: 'DELETE' })
    if (!r.ok) { flash('Failed to delete.', true); return }
    flash('Announcement deleted.')
    load()
  }

  const activeCount = items.filter(a => a.is_active).length
  const s = SEV[form.severity]

  return (
    <div className="max-w-5xl mx-auto space-y-6">

      {/* ── Header ── */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">🚨 Urgent Alerts</h1>
          <p className="text-sm text-gray-500 mt-1">
            Publish emergency banners instantly across the public site and student dashboard.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-white text-sm font-semibold shadow-sm hover:opacity-90 active:opacity-75 transition flex-shrink-0"
          style={{ backgroundColor: accent }}>
          + New Alert
        </button>
      </div>

      {/* ── Stats strip ── */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Total Alerts',  value: items.length,                color: 'text-gray-900'  },
          { label: 'Live Now',      value: activeCount,                 color: 'text-green-600' },
          { label: 'Inactive / Off', value: items.length - activeCount, color: 'text-gray-400'  },
        ].map(st => (
          <div key={st.label} className="bg-white rounded-2xl border border-gray-100 px-5 py-4 shadow-sm">
            <p className={`text-2xl font-bold tabular-nums ${st.color}`}>{st.value}</p>
            <p className="text-xs text-gray-500 mt-0.5">{st.label}</p>
          </div>
        ))}
      </div>

      {/* ── Toast feedback ── */}
      {error   && (
        <div className="bg-red-50 border border-red-200 text-red-800 text-sm px-4 py-3 rounded-xl flex items-center gap-2">
          <span>❌</span> {error}
        </div>
      )}
      {success && (
        <div className="bg-green-50 border border-green-200 text-green-800 text-sm px-4 py-3 rounded-xl flex items-center gap-2">
          <span>✅</span> {success}
        </div>
      )}

      {/* ── Create / Edit Form ── */}
      {showForm && (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-md overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="font-semibold text-gray-900">
              {editId ? '✏️ Edit Alert' : '🚀 Create New Alert'}
            </h2>
            <button
              onClick={() => setShowForm(false)}
              className="text-gray-400 hover:text-gray-700 text-2xl leading-none transition"
              aria-label="Close form">
              ×
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-gray-100">

            {/* Form fields */}
            <form onSubmit={handleSubmit} className="p-6 space-y-5">

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                  Title *
                </label>
                <input
                  value={form.title}
                  onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                  placeholder="e.g. Exam schedule updated"
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-offset-1 transition"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                  Message *
                </label>
                <textarea
                  rows={3}
                  value={form.body}
                  onChange={e => setForm(f => ({ ...f, body: e.target.value }))}
                  placeholder="Full announcement text shown to users…"
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 resize-none transition"
                />
              </div>

              {/* Severity */}
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                  Severity
                </label>
                <div className="flex gap-2">
                  {(['info', 'warning', 'critical'] as Severity[]).map(sev => (
                    <button key={sev} type="button"
                      onClick={() => setForm(f => ({ ...f, severity: sev }))}
                      className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl border text-sm font-medium transition ${
                        form.severity === sev
                          ? `${SEV[sev].bg} ${SEV[sev].border} ${SEV[sev].text} ring-2 ring-offset-1`
                          : 'border-gray-200 text-gray-500 hover:bg-gray-50'
                      }`}>
                      <span>{SEV[sev].icon}</span>
                      {SEV[sev].label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Target */}
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                  Show To
                </label>
                <select
                  value={form.target}
                  onChange={e => setForm(f => ({ ...f, target: e.target.value as Target }))}
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 transition bg-white">
                  {(Object.entries(TARGET_LABELS) as [Target, string][]).map(([v, label]) => (
                    <option key={v} value={v}>{label}</option>
                  ))}
                </select>
              </div>

              {/* Checkboxes */}
              <div className="flex gap-6">
                <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={e => setForm(f => ({ ...f, is_active: e.target.checked }))}
                    className="rounded"
                  />
                  Publish immediately
                </label>
                <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={form.is_dismissible}
                    onChange={e => setForm(f => ({ ...f, is_dismissible: e.target.checked }))}
                    className="rounded"
                  />
                  Dismissible by user
                </label>
              </div>

              {/* Expiry */}
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                  Auto-Expire <span className="normal-case text-gray-400 font-normal">(optional)</span>
                </label>
                <input
                  type="datetime-local"
                  value={form.expires_at}
                  onChange={e => setForm(f => ({ ...f, expires_at: e.target.value }))}
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 transition"
                />
              </div>

              <div className="flex gap-3 pt-1">
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 rounded-xl text-white text-sm font-semibold disabled:opacity-50 transition hover:opacity-90 active:opacity-75"
                  style={{ backgroundColor: accent }}>
                  {saving ? 'Saving…' : editId ? 'Update Alert' : '🚀 Publish Alert'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50 transition">
                  Cancel
                </button>
              </div>
            </form>

            {/* Live Preview */}
            <div className="p-6 bg-gray-50">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">✨ Live Preview</p>
              {form.title || form.body ? (
                <div className={`flex items-start gap-3 rounded-xl border px-4 py-3 ${
                  form.severity === 'warning' ? 'border-l-4 border-l-amber-400' : ''
                } ${s.bg} ${s.border}`}>
                  <span className={`text-lg flex-shrink-0 mt-0.5 ${
                    form.severity === 'critical' ? 'animate-bounce' : ''
                  }`}>{s.icon}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className={`text-sm font-semibold ${s.text}`}>
                        {form.title || 'Your title here'}
                      </p>
                      <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium capitalize ${s.badge}`}>
                        {form.severity}
                      </span>
                      {form.severity === 'critical' && (
                        <span className="flex items-center gap-1 text-xs text-red-600 font-semibold">
                          <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse inline-block" />
                          URGENT
                        </span>
                      )}
                    </div>
                    {form.body && (
                      <p className={`text-sm mt-0.5 ${s.text} opacity-80`}>{form.body}</p>
                    )}
                  </div>
                  {form.is_dismissible && (
                    <span className={`flex-shrink-0 text-xl leading-none opacity-40 ${s.text}`}>×</span>
                  )}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-28 text-center text-gray-400">
                  <span className="text-3xl mb-2">👆</span>
                  <p className="text-sm">Fill in the form to see a live preview</p>
                </div>
              )}
              <div className="mt-4 p-3 bg-white rounded-xl border border-gray-100">
                <p className="text-xs text-gray-500 font-medium mb-1">Audience</p>
                <p className="text-sm text-gray-700">{TARGET_LABELS[form.target]}</p>
              </div>
              {form.expires_at && (
                <div className="mt-2 p-3 bg-white rounded-xl border border-gray-100">
                  <p className="text-xs text-gray-500 font-medium mb-1">Auto-expires</p>
                  <p className="text-sm text-gray-700">
                    {new Date(form.expires_at).toLocaleString()}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Announcements list ── */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2].map(i => (
            <div key={i} className="h-20 bg-gray-100 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-gray-200 py-16 flex flex-col items-center text-center">
          <span className="text-5xl mb-4">🛡️</span>
          <h3 className="font-semibold text-gray-700 text-lg">No alerts yet</h3>
          <p className="text-sm text-gray-400 mt-1 max-w-xs">
            Create your first urgent announcement. It will appear instantly across the platform — no page refresh needed.
          </p>
          <button
            onClick={openCreate}
            className="mt-5 px-5 py-2.5 rounded-xl text-white text-sm font-semibold hover:opacity-90 transition"
            style={{ backgroundColor: accent }}>
            Create First Alert
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map(a => {
            const st     = SEV[a.severity]
            const isExpired = a.expires_at ? new Date(a.expires_at) < new Date() : false
            return (
              <div
                key={a.id}
                className={`bg-white rounded-2xl border shadow-sm overflow-hidden transition-opacity ${
                  a.is_active && !isExpired ? 'border-gray-200 opacity-100' : 'border-gray-100 opacity-55'
                }`}>
                {/* top colour stripe */}
                <div className={`h-1 w-full ${st.dot}`} />
                <div className="px-5 py-4 flex items-start gap-4">
                  <span className="text-2xl flex-shrink-0">{st.icon}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-gray-900 text-sm">{a.title}</p>
                      <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium capitalize ${st.badge}`}>
                        {a.severity}
                      </span>
                      {a.is_active && !isExpired && (
                        <span className="flex items-center gap-1 text-xs text-green-600 font-semibold">
                          <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse inline-block" />
                          LIVE
                        </span>
                      )}
                      {isExpired && (
                        <span className="text-xs text-gray-400 font-medium">Expired</span>
                      )}
                    </div>
                    <p className="text-sm text-gray-500 mt-0.5 line-clamp-1">{a.body}</p>
                    <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                      <span className="text-xs text-gray-400">{TARGET_LABELS[a.target]}</span>
                      {a.expires_at && (
                        <span className="text-xs text-gray-400">
                          · Expires {new Date(a.expires_at).toLocaleDateString()}
                        </span>
                      )}
                      {a.is_dismissible && (
                        <span className="text-xs text-gray-400">· Dismissible</span>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {/* Toggle */}
                    <button
                      onClick={() => toggleActive(a)}
                      title={a.is_active ? 'Deactivate' : 'Activate'}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                        a.is_active ? 'bg-green-500' : 'bg-gray-200'
                      }`}>
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                          a.is_active ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                    <button
                      onClick={() => openEdit(a)}
                      className="p-2 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition"
                      title="Edit">
                      ✏️
                    </button>
                    <button
                      onClick={() => handleDelete(a.id)}
                      className="p-2 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition"
                      title="Delete">
                      🗑️
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
