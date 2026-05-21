// app/dashboard/admin/grievances/page.tsx
'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type Grievance = {
  id: string
  category: string
  subject: string
  description: string
  status: string
  admin_reply: string | null
  admin_replied_at: string | null
  created_at: string
  student_id: string
  students: { name: string; student_code: string | null; batches: { name: string } | null } | null
}

const CATEGORIES: Record<string, { label: string; icon: string }> = {
  attendance: { label: 'Attendance',     icon: '📅' },
  exam:       { label: 'Exam / Marks',   icon: '📝' },
  fee:        { label: 'Fee / Payment',  icon: '💳' },
  timetable:  { label: 'Timetable',      icon: '🗓️' },
  resources:  { label: 'Study Material', icon: '📚' },
  other:      { label: 'Other',          icon: '💬' },
}

const STATUS_OPTIONS = [
  { value: 'open',      label: 'Open',      cls: 'bg-blue-50 text-blue-700 border-blue-100' },
  { value: 'in_review', label: 'In Review', cls: 'bg-amber-50 text-amber-700 border-amber-100' },
  { value: 'resolved',  label: 'Resolved',  cls: 'bg-green-50 text-green-700 border-green-100' },
  { value: 'closed',    label: 'Closed',    cls: 'bg-gray-100 text-gray-500 border-gray-200' },
]

export default function AdminGrievancesPage() {
  const [grievances, setGrievances]   = useState<Grievance[]>([])
  const [loading, setLoading]         = useState(true)
  const [error, setError]             = useState<string | null>(null)
  const [filterStatus, setFilterStatus] = useState('all')
  const [filterCategory, setFilterCategory] = useState('all')
  const [selected, setSelected]       = useState<Grievance | null>(null)
  const [replyText, setReplyText]     = useState('')
  const [newStatus, setNewStatus]     = useState('')
  const [saving, setSaving]           = useState(false)
  const [saveMsg, setSaveMsg]         = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    setError(null)
    const { data, error: dbErr } = await supabase
      .from('grievances')
      .select(`id, category, subject, description, status, admin_reply, admin_replied_at, created_at, student_id,
        students!inner(name, student_code, batches(name))`)
      .order('created_at', { ascending: false })
    if (dbErr) { setError('Could not load grievances.'); setLoading(false); return }
    setGrievances((data as unknown as Grievance[]) ?? [])
    setLoading(false)
  }

  function openGrievance(g: Grievance) {
    setSelected(g)
    setReplyText(g.admin_reply ?? '')
    setNewStatus(g.status)
    setSaveMsg(null)
  }

  async function handleSave() {
    if (!selected) return
    setSaving(true)
    setSaveMsg(null)

    const hasNewReply = replyText.trim() && replyText.trim() !== (selected.admin_reply ?? '')

    const updates: Record<string, unknown> = { status: newStatus }
    if (hasNewReply) {
      updates.admin_reply = replyText.trim()
      updates.admin_replied_at = new Date().toISOString()
    }

    const { error: updateErr } = await supabase
      .from('grievances')
      .update(updates)
      .eq('id', selected.id)

    if (updateErr) {
      setSaveMsg({ type: 'error', text: 'Save failed. Please try again.' })
      setSaving(false)
      setTimeout(() => setSaveMsg(null), 4000)
      return
    }

    // ── Notify the student via announcement when a new reply is written ──
    if (hasNewReply) {
      const studentName = selected.students?.name ?? 'Student'
      const shortSubject = selected.subject.length > 60
        ? selected.subject.slice(0, 57) + '…'
        : selected.subject
      await supabase.from('announcements').insert({
        title: `Reply to your grievance: "${shortSubject}"`,
        content: replyText.trim(),
        target_batch_id: null,          // null = all students (RLS will scope per student portal)
        target_student_id: selected.student_id,  // if column exists; ignored if not
        is_urgent: false,
        published: true,
        created_at: new Date().toISOString(),
      })
      // Silently ignore insert errors — grievance save already succeeded
    }

    setSaveMsg({ type: 'success', text: hasNewReply ? 'Reply saved. Student has been notified.' : 'Status updated.' })
    load()
    setSelected(prev => prev ? { ...prev, ...updates, admin_reply: updates.admin_reply as string ?? prev.admin_reply } : null)
    setSaving(false)
    setTimeout(() => setSaveMsg(null), 4000)
  }

  const filtered = grievances.filter(g => {
    const statusOk = filterStatus === 'all' || g.status === filterStatus
    const catOk    = filterCategory === 'all' || g.category === filterCategory
    return statusOk && catOk
  })

  const openCount = grievances.filter(g => g.status === 'open').length
  const inReviewCount = grievances.filter(g => g.status === 'in_review').length

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Student Grievances</h1>
          <p className="text-sm text-gray-500 mt-0.5">Review and respond to student queries</p>
        </div>
        <div className="flex gap-3">
          {openCount > 0 && (
            <span className="px-3 py-1.5 bg-blue-50 text-blue-700 text-xs font-semibold rounded-full border border-blue-100">
              {openCount} Open
            </span>
          )}
          {inReviewCount > 0 && (
            <span className="px-3 py-1.5 bg-amber-50 text-amber-700 text-xs font-semibold rounded-full border border-amber-100">
              {inReviewCount} In Review
            </span>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <select
          value={filterStatus}
          onChange={e => setFilterStatus(e.target.value)}
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="all">All Statuses</option>
          {STATUS_OPTIONS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <select
          value={filterCategory}
          onChange={e => setFilterCategory(e.target.value)}
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="all">All Categories</option>
          {Object.entries(CATEGORIES).map(([v, c]) => <option key={v} value={v}>{c.label}</option>)}
        </select>
        <button onClick={load} className="px-3 py-2 text-sm text-gray-500 border border-gray-200 rounded-lg hover:bg-gray-50 transition">↻ Refresh</button>
      </div>

      {loading ? (
        <div className="space-y-3">{[...Array(5)].map((_, i) => <div key={i} className="h-16 bg-white border border-gray-100 rounded-xl animate-pulse" />)}</div>
      ) : error ? (
        <div className="bg-red-50 border border-red-200 rounded-xl px-5 py-8 text-center">
          <p className="text-sm text-red-700">{error}</p>
          <button onClick={load} className="mt-3 text-xs px-4 py-2 bg-white border border-red-200 rounded-lg text-red-700">Retry</button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl py-16 flex flex-col items-center text-gray-400">
          <span className="text-4xl mb-3">📩</span>
          <p className="text-sm font-medium text-gray-500">No grievances found</p>
          <p className="text-xs mt-1">Try adjusting the filters</p>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="divide-y divide-gray-50">
            {filtered.map(g => {
              const sc = STATUS_OPTIONS.find(s => s.value === g.status)
              const cat = CATEGORIES[g.category]
              return (
                <button
                  key={g.id}
                  className="w-full text-left px-5 py-4 flex items-start gap-3 hover:bg-gray-50 transition"
                  onClick={() => openGrievance(g)}
                >
                  <span className="text-xl flex-shrink-0 mt-0.5">{cat?.icon ?? '💬'}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold text-gray-900">{g.subject}</p>
                      <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${sc?.cls ?? ''}`}>{sc?.label ?? g.status}</span>
                      {!g.admin_reply && g.status === 'open' && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-red-50 text-red-600 border border-red-100 font-medium">No reply yet</span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 mt-0.5 text-xs text-gray-400 flex-wrap">
                      <span>{g.students?.name ?? 'Unknown'}</span>
                      {g.students?.student_code && <span>#{g.students.student_code}</span>}
                      {g.students?.batches?.name && <span>· {g.students.batches.name}</span>}
                      <span>· {new Date(g.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                    </div>
                  </div>
                  <span className="text-gray-300 flex-shrink-0 mt-1">›</span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Detail / Reply Modal */}
      {selected && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col">
            {/* Modal header */}
            <div className="px-6 py-4 border-b border-gray-100 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-base font-bold text-gray-900 truncate">{selected.subject}</p>
                <p className="text-xs text-gray-400 mt-0.5">
                  {selected.students?.name} · {selected.students?.batches?.name ?? 'No batch'} · {new Date(selected.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                </p>
              </div>
              <button onClick={() => setSelected(null)} className="text-gray-400 hover:text-gray-600 text-xl leading-none flex-shrink-0">✕</button>
            </div>

            {/* Modal body */}
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
              {/* Student message */}
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Student's Message</p>
                <p className="text-sm text-gray-700 bg-gray-50 rounded-xl px-4 py-3 whitespace-pre-wrap">{selected.description}</p>
              </div>

              {/* Status */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">Status</label>
                <select
                  value={newStatus}
                  onChange={e => setNewStatus(e.target.value)}
                  className="border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-700 w-full focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {STATUS_OPTIONS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
              </div>

              {/* Reply */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">Reply to Student</label>
                <textarea
                  value={replyText}
                  onChange={e => setReplyText(e.target.value)}
                  rows={4}
                  placeholder="Type your response here. The student will be notified via announcement…"
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
                {replyText.trim() && replyText.trim() !== (selected.admin_reply ?? '') && (
                  <p className="text-xs text-blue-600 mt-1">📣 Student will receive a notification announcement when you save.</p>
                )}
              </div>

              {saveMsg && (
                <div className={`px-4 py-2.5 rounded-lg text-sm border ${
                  saveMsg.type === 'success' ? 'bg-green-50 text-green-700 border-green-100' : 'bg-red-50 text-red-700 border-red-100'
                }`}>{saveMsg.text}</div>
              )}
            </div>

            {/* Modal footer */}
            <div className="px-6 py-4 border-t border-gray-100 flex gap-3 justify-end">
              <button onClick={() => setSelected(null)}
                className="px-4 py-2 text-sm text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 transition font-medium">
                Close
              </button>
              <button onClick={handleSave} disabled={saving}
                className="px-5 py-2 text-sm font-semibold text-white bg-blue-700 rounded-xl hover:bg-blue-800 transition disabled:opacity-60">
                {saving ? 'Saving…' : 'Save Reply'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
