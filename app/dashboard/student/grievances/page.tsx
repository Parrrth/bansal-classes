// app/dashboard/student/grievances/page.tsx
'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useStudentContext } from '@/context/StudentContext'
import { useGlobalConfig } from '@/context/GlobalConfigContext'
import { studentAccent } from '@/lib/studentAccent'

// FIX: supabase client was at module level (stale auth). Moved inside effects.

type Grievance = {
  id: string
  category: string
  subject: string
  description: string
  status: string
  admin_reply: string | null
  admin_replied_at: string | null
  created_at: string
  updated_at: string
}

const CATEGORIES = [
  { value: 'attendance', label: 'Attendance', icon: '📅' },
  { value: 'exam',       label: 'Exam / Marks', icon: '📝' },
  { value: 'fee',        label: 'Fee / Payment', icon: '💳' },
  { value: 'timetable',  label: 'Timetable', icon: '🗓️' },
  { value: 'resources',  label: 'Study Material', icon: '📚' },
  { value: 'other',      label: 'Other', icon: '💬' },
]

const STATUS_CONFIG: Record<string, { label: string; cls: string; dot: string }> = {
  open:      { label: 'Open',      cls: 'bg-blue-50 text-blue-700 border-blue-100',    dot: 'bg-blue-500' },
  in_review: { label: 'In Review', cls: 'bg-amber-50 text-amber-700 border-amber-100', dot: 'bg-amber-500' },
  resolved:  { label: 'Resolved',  cls: 'bg-green-50 text-green-700 border-green-100', dot: 'bg-green-500' },
  closed:    { label: 'Closed',    cls: 'bg-gray-100 text-gray-500 border-gray-200',   dot: 'bg-gray-400' },
}

export default function GrievancesPage() {
  const { student, loaded } = useStudentContext()
  const { config } = useGlobalConfig()
  const accent = studentAccent(config)

  const [grievances, setGrievances] = useState<Grievance[]>([])
  const [loading, setLoading]       = useState(true)
  const [error, setError]           = useState<string | null>(null)
  const [showForm, setShowForm]     = useState(false)
  const [expanded, setExpanded]     = useState<string | null>(null)
  const [filterStatus, setFilterStatus] = useState<string>('all')

  const [category, setCategory]       = useState('other')
  const [subject, setSubject]         = useState('')
  const [description, setDescription] = useState('')
  const [submitting, setSubmitting]   = useState(false)
  const [formMsg, setFormMsg]         = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  useEffect(() => {
    if (!loaded) return
    if (!student) { setLoading(false); return }

    const supabase = createClient()

    async function load() {
      setLoading(true)
      setError(null)
      // FIX: filter by student.id — was fetching ALL grievances across all students!
      const { data, error: dbErr } = await supabase
        .from('grievances')
        .select('id, category, subject, description, status, admin_reply, admin_replied_at, created_at, updated_at')
        .eq('student_id', student!.id)
        .order('created_at', { ascending: false })
      if (dbErr) { setError('Could not load grievances. Please refresh.'); setLoading(false); return }
      setGrievances(data ?? [])
      setLoading(false)
    }

    load()

    // Realtime: refresh on any change to this student's grievances
    const channel = supabase
      .channel(`grievances-student-${student.id}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'grievances',
        filter: `student_id=eq.${student.id}`,
      }, () => { load() })
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [loaded, student])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!student) return
    if (!subject.trim() || !description.trim()) {
      setFormMsg({ type: 'error', text: 'Please fill in all fields.' })
      return
    }
    setSubmitting(true)
    setFormMsg(null)
    const supabase = createClient()
    const { error: insertErr } = await supabase.from('grievances').insert({
      student_id:  student.id,
      tenant_id:   student.tenant_id,
      category,
      subject:     subject.trim(),
      description: description.trim(),
    })
    if (insertErr) {
      console.error('[grievances] insert error:', insertErr.message)
      setFormMsg({ type: 'error', text: 'Could not submit. Please try again.' })
    } else {
      setFormMsg({ type: 'success', text: 'Grievance submitted successfully. The admin will review it shortly.' })
      setSubject('')
      setDescription('')
      setCategory('other')
      setShowForm(false)
    }
    setSubmitting(false)
    setTimeout(() => setFormMsg(null), 6000)
  }

  const filtered = filterStatus === 'all'
    ? grievances
    : grievances.filter(g => g.status === filterStatus)

  // Wait for context
  if (!loaded) {
    return (
      <div className="space-y-3 max-w-3xl mx-auto">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="h-20 bg-white border border-gray-100 rounded-2xl animate-pulse" />
        ))}
      </div>
    )
  }

  if (!student) {
    return (
      <div className="flex flex-col items-center justify-center h-48 gap-2 text-center">
        <p className="text-sm font-medium text-red-600">Student profile not found.</p>
        <p className="text-xs text-gray-500">Please contact your administrator.</p>
      </div>
    )
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Grievances</h1>
          <p className="text-sm text-gray-500 mt-0.5">Submit queries or complaints — admin will respond here</p>
        </div>
        <button
          onClick={() => setShowForm(v => !v)}
          className="flex-shrink-0 flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white transition hover:opacity-90"
          style={{ backgroundColor: accent }}
        >
          <span className="text-base">{showForm ? '✕' : '+'}</span>
          {showForm ? 'Cancel' : 'New Grievance'}
        </button>
      </div>

      {formMsg && (
        <div className={`px-4 py-3 rounded-xl text-sm border ${
          formMsg.type === 'success'
            ? 'bg-green-50 text-green-700 border-green-100'
            : 'bg-red-50 text-red-700 border-red-100'
        }`}>
          {formMsg.text}
        </div>
      )}

      {showForm && (
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-900">Submit a New Grievance</h2>
            <p className="text-xs text-gray-400 mt-0.5">Be specific — this helps admin resolve it faster</p>
          </div>
          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-2">Category</label>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {CATEGORIES.map(cat => (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => setCategory(cat.value)}
                    className={`flex flex-col items-center gap-1 py-2 px-1 rounded-xl border text-xs font-medium transition ${
                      category === cat.value
                        ? 'border-transparent text-white'
                        : 'border-gray-200 text-gray-600 hover:border-gray-300 bg-gray-50'
                    }`}
                    style={category === cat.value ? { backgroundColor: accent, borderColor: accent } : {}}
                  >
                    <span className="text-lg">{cat.icon}</span>
                    <span className="text-center leading-tight">{cat.label}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                Subject <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                value={subject}
                onChange={e => setSubject(e.target.value)}
                maxLength={100}
                placeholder="Short summary of your issue…"
                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:border-transparent"
                required
              />
              <p className="text-xs text-gray-400 mt-1 text-right">{subject.length}/100</p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                Description <span className="text-red-400">*</span>
              </label>
              <textarea
                value={description}
                onChange={e => setDescription(e.target.value)}
                rows={4}
                maxLength={1000}
                placeholder="Describe your issue in detail…"
                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:border-transparent resize-none"
                required
              />
              <p className="text-xs text-gray-400 mt-1 text-right">{description.length}/1000</p>
            </div>
            <div className="flex gap-3 justify-end pt-1">
              <button type="button" onClick={() => setShowForm(false)}
                className="px-4 py-2 text-sm text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 transition font-medium">
                Cancel
              </button>
              <button type="submit" disabled={submitting}
                className="px-5 py-2 text-sm font-semibold text-white rounded-xl hover:opacity-90 transition disabled:opacity-60"
                style={{ backgroundColor: accent }}>
                {submitting ? 'Submitting…' : 'Submit Grievance'}
              </button>
            </div>
          </form>
        </div>
      )}

      {!loading && grievances.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          {['all', 'open', 'in_review', 'resolved', 'closed'].map(s => (
            <button
              key={s}
              onClick={() => setFilterStatus(s)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                filterStatus === s ? 'text-white border-transparent' : 'text-gray-600 border-gray-200 bg-white hover:bg-gray-50'
              }`}
              style={filterStatus === s ? { backgroundColor: accent, borderColor: accent } : {}}
            >
              {s === 'all' ? 'All' : STATUS_CONFIG[s]?.label ?? s}
              {s === 'all'
                ? ` (${grievances.length})`
                : ` (${grievances.filter(g => g.status === s).length})`
              }
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-20 bg-white border border-gray-100 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="bg-red-50 border border-red-200 rounded-xl px-5 py-8 flex flex-col items-center text-center">
          <span className="text-3xl mb-3">⚠️</span>
          <p className="text-sm text-red-700 font-medium">{error}</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-2xl py-16 flex flex-col items-center text-gray-400">
          <span className="text-5xl mb-4">📩</span>
          <h3 className="text-base font-semibold text-gray-700">
            {filterStatus === 'all' ? 'No grievances yet' : `No ${STATUS_CONFIG[filterStatus]?.label ?? filterStatus} grievances`}
          </h3>
          <p className="text-sm text-gray-400 mt-1 max-w-xs text-center">
            {filterStatus === 'all'
              ? 'Use the button above to submit a query or complaint'
              : 'Try a different filter'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(g => {
            const sc = STATUS_CONFIG[g.status] ?? STATUS_CONFIG['open']
            const cat = CATEGORIES.find(c => c.value === g.category)
            const isExpanded = expanded === g.id
            return (
              <div key={g.id} className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
                <button
                  className="w-full text-left px-5 py-4 flex items-start gap-3 hover:bg-gray-50 transition"
                  onClick={() => setExpanded(isExpanded ? null : g.id)}
                >
                  <span className="text-2xl flex-shrink-0 mt-0.5">{cat?.icon ?? '💬'}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold text-gray-900">{g.subject}</p>
                      <span className={`text-xs px-2 py-0.5 rounded-full border font-medium flex items-center gap-1 ${sc.cls}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${sc.dot}`} />
                        {sc.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 mt-1 text-xs text-gray-400 flex-wrap">
                      <span>{cat?.label ?? g.category}</span>
                      <span>·</span>
                      <span>{new Date(g.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                      {g.admin_reply && <span className="text-green-600 font-medium">· Admin replied</span>}
                    </div>
                  </div>
                  <span className={`text-gray-400 flex-shrink-0 mt-1 transition-transform ${isExpanded ? 'rotate-180' : ''}`}>▾</span>
                </button>
                {isExpanded && (
                  <div className="px-5 pb-5 border-t border-gray-50 space-y-4">
                    <div className="pt-4">
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Your Message</p>
                      <p className="text-sm text-gray-700 whitespace-pre-wrap bg-gray-50 rounded-xl px-4 py-3">{g.description}</p>
                    </div>
                    {g.admin_reply ? (
                      <div>
                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Admin Reply</p>
                        <div className="bg-green-50 border border-green-100 rounded-xl px-4 py-3">
                          <p className="text-sm text-gray-800 whitespace-pre-wrap">{g.admin_reply}</p>
                          {g.admin_replied_at && (
                            <p className="text-xs text-gray-400 mt-2">
                              Replied on {new Date(g.admin_replied_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                            </p>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="bg-amber-50 border border-amber-100 rounded-xl px-4 py-3">
                        <p className="text-xs text-amber-700">⏳ Awaiting admin response…</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
