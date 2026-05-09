// app/dashboard/admin/timetable/page.tsx
'use client'

import { useEffect, useState, useCallback, useRef, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

const DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']
const DAY_SHORT: Record<string,string> = {
  Monday:'Mon', Tuesday:'Tue', Wednesday:'Wed', Thursday:'Thu',
  Friday:'Fri', Saturday:'Sat', Sunday:'Sun',
}

type Batch = { id: string; name: string }
type Slot = {
  id: string; batch_id: string; day_of_week: string
  start_time: string; end_time: string; subject: string
  faculty_name: string | null; room: string | null; notes: string | null; is_active: boolean
}

const EMPTY_FORM = {
  day_of_week: 'Monday', start_time: '09:00', end_time: '10:00',
  subject: '', faculty_name: '', room: '', notes: '', is_active: true,
}

/* ── Subject colour palette (deterministic by subject name) ── */
const SUBJECT_PALETTES = [
  { bg: 'bg-blue-100',   text: 'text-blue-800',   border: 'border-blue-200',   dot: 'bg-blue-500'   },
  { bg: 'bg-violet-100', text: 'text-violet-800', border: 'border-violet-200', dot: 'bg-violet-500' },
  { bg: 'bg-emerald-100',text: 'text-emerald-800',border: 'border-emerald-200',dot: 'bg-emerald-500'},
  { bg: 'bg-amber-100',  text: 'text-amber-800',  border: 'border-amber-200',  dot: 'bg-amber-500'  },
  { bg: 'bg-rose-100',   text: 'text-rose-800',   border: 'border-rose-200',   dot: 'bg-rose-500'   },
  { bg: 'bg-cyan-100',   text: 'text-cyan-800',   border: 'border-cyan-200',   dot: 'bg-cyan-500'   },
  { bg: 'bg-orange-100', text: 'text-orange-800', border: 'border-orange-200', dot: 'bg-orange-500' },
  { bg: 'bg-pink-100',   text: 'text-pink-800',   border: 'border-pink-200',   dot: 'bg-pink-500'   },
]

function subjectColor(subject: string) {
  let hash = 0
  for (let i = 0; i < subject.length; i++) hash = (hash * 31 + subject.charCodeAt(i)) & 0xffff
  return SUBJECT_PALETTES[hash % SUBJECT_PALETTES.length]
}

function fmt(t: string) { return t.slice(0, 5) }

function isNowInSlot(slot: Slot): boolean {
  const now = new Date()
  const [sh, sm] = slot.start_time.split(':').map(Number)
  const [eh, em] = slot.end_time.split(':').map(Number)
  const nowMin = now.getHours() * 60 + now.getMinutes()
  return nowMin >= sh * 60 + sm && nowMin < eh * 60 + em
}

function todayName(): string {
  return ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][new Date().getDay()]
}

function detectConflicts(slots: Slot[]): Set<string> {
  const conflicted = new Set<string>()
  const byDay: Record<string, Slot[]> = {}
  slots.forEach(s => { (byDay[s.day_of_week] = byDay[s.day_of_week] ?? []).push(s) })
  Object.values(byDay).forEach(daySlots => {
    for (let i = 0; i < daySlots.length; i++) {
      for (let j = i + 1; j < daySlots.length; j++) {
        const a = daySlots[i], b = daySlots[j]
        const aStart = a.start_time, aEnd = a.end_time
        const bStart = b.start_time, bEnd = b.end_time
        if (aStart < bEnd && bStart < aEnd) {
          conflicted.add(a.id); conflicted.add(b.id)
        }
      }
    }
  })
  return conflicted
}

const INPUT = `w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white transition`

/* ══════════════════════════════════════════════════════════════ */
export default function TimetablePage() {
  const [batches, setBatches]     = useState<Batch[]>([])
  const [allSlots, setAllSlots]   = useState<Slot[]>([])
  const [loading, setLoading]     = useState(true)
  const [selectedBatch, setSelectedBatch] = useState<string | null>(null)
  const [toast, setToast]         = useState<{msg:string;type:'success'|'error'}|null>(null)
  const [now, setNow]             = useState(new Date())
  const [hoveredBatch, setHoveredBatch] = useState<string|null>(null)
  const hoverTimer                = useRef<ReturnType<typeof setTimeout>|null>(null)

  /* form state */
  const [editSlot, setEditSlot]   = useState<Slot|null>(null)
  const [showForm, setShowForm]   = useState(false)
  const [formDay, setFormDay]     = useState('Monday')
  const [form, setForm]           = useState(EMPTY_FORM)
  const [saving, setSaving]       = useState(false)
  const [deleting, setDeleting]   = useState<string|null>(null)

  /* clock tick every minute */
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(t)
  }, [])

  const loadAll = useCallback(async () => {
    setLoading(true)
    const res = await fetch('/api/admin/get-all-timetables')
    if (res.ok) {
      const { batches: b, slots: s } = await res.json()
      setBatches(b)
      setAllSlots(s)
    }
    setLoading(false)
  }, [])

  useEffect(() => { loadAll() }, [loadAll])

  const showToast = (msg: string, type: 'success'|'error' = 'success') => {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3500)
  }

  /* ── Slots per batch ── */
  const slotsByBatch = useMemo(() => {
    const m: Record<string, Slot[]> = {}
    batches.forEach(b => { m[b.id] = [] })
    allSlots.forEach(s => { (m[s.batch_id] = m[s.batch_id] ?? []).push(s) })
    return m
  }, [batches, allSlots])

  const today = todayName()

  /* ── Stats ── */
  const batchesWithTodayClasses = batches.filter(b =>
    (slotsByBatch[b.id] ?? []).some(s => s.day_of_week === today)
  ).length
  const totalWeeklySlots = allSlots.length
  const liveSlots = allSlots.filter(isNowInSlot)

  /* ── Conflicts per batch ── */
  const conflictsByBatch = useMemo(() => {
    const m: Record<string, Set<string>> = {}
    batches.forEach(b => { m[b.id] = detectConflicts(slotsByBatch[b.id] ?? []) })
    return m
  }, [batches, slotsByBatch])

  /* ── Save slot ── */
  async function handleSave() {
    if (!form.subject.trim()) { showToast('Subject is required', 'error'); return }
    if (form.start_time >= form.end_time) { showToast('End time must be after start time', 'error'); return }
    if (!selectedBatch) return
    setSaving(true)
    const slot = {
      batch_id: selectedBatch,
      day_of_week: form.day_of_week,
      start_time: form.start_time,
      end_time: form.end_time,
      subject: form.subject.trim(),
      faculty_name: form.faculty_name.trim() || null,
      room: form.room.trim() || null,
      notes: form.notes.trim() || null,
      is_active: form.is_active,
    }
    const res = await fetch('/api/admin/manage-timetable', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(editSlot
        ? { action: 'update', slotId: editSlot.id, slot }
        : { action: 'create', slot }),
    })
    const result = await res.json()
    if (!res.ok) { showToast(result.error ?? 'Failed', 'error'); setSaving(false); return }
    showToast(editSlot ? '✅ Slot updated' : '✅ Slot added')
    setShowForm(false); setEditSlot(null)
    await loadAll()
    setSaving(false)
  }

  async function handleDelete(slotId: string) {
    if (!confirm('Delete this slot?')) return
    setDeleting(slotId)
    await fetch('/api/admin/manage-timetable', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
      body: JSON.stringify({ action: 'delete', slotId }),
    })
    await loadAll()
    setDeleting(null)
    showToast('🗑 Slot deleted')
  }

  function openCreate(day: string) {
    setEditSlot(null)
    setFormDay(day)
    setForm({ ...EMPTY_FORM, day_of_week: day })
    setShowForm(true)
  }

  function openEdit(s: Slot) {
    setEditSlot(s)
    setFormDay(s.day_of_week)
    setForm({
      day_of_week: s.day_of_week,
      start_time: fmt(s.start_time),
      end_time: fmt(s.end_time),
      subject: s.subject,
      faculty_name: s.faculty_name ?? '',
      room: s.room ?? '',
      notes: s.notes ?? '',
      is_active: s.is_active,
    })
    setShowForm(true)
  }

  /* ── selected batch slots grouped by day ── */
  const selectedSlots = selectedBatch ? (slotsByBatch[selectedBatch] ?? []) : []
  const byDay = useMemo(() => {
    const m: Record<string, Slot[]> = {}
    DAYS.forEach(d => { m[d] = [] })
    selectedSlots.forEach(s => m[s.day_of_week].push(s))
    DAYS.forEach(d => m[d].sort((a,b) => a.start_time.localeCompare(b.start_time)))
    return m
  }, [selectedSlots])

  const selectedBatchName = batches.find(b => b.id === selectedBatch)?.name ?? ''
  const selectedConflicts = selectedBatch ? (conflictsByBatch[selectedBatch] ?? new Set()) : new Set<string>()

  /* ══════════════════════════════ RENDER ══════════════════════════════ */
  return (
    <div className="space-y-6 max-w-full">

      {/* Toast */}
      {toast && (
        <div className={`fixed top-5 right-5 z-50 px-5 py-3 rounded-xl shadow-lg text-sm font-medium ${
          toast.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'
        }`}>{toast.msg}</div>
      )}

      {/* ── Header ── */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Timetable Manager</h1>
          <p className="text-sm text-gray-500 mt-0.5">All batches · Today's schedule · Edit inline</p>
        </div>
        {selectedBatch && (
          <div className="flex gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-gray-300 bg-white text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition">
              🖨 Print
            </button>
            <button
              onClick={() => { setSelectedBatch(null); setShowForm(false) }}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-gray-300 bg-white text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition">
              ← All Batches
            </button>
            <button
              onClick={() => openCreate(today)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition">
              + Add Slot
            </button>
          </div>
        )}
      </div>

      {/* ── Stats bar ── */}
      {!loading && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <MiniStat label="Active Batches" value={batches.length} icon="📚" />
          <MiniStat label="Weekly Slots" value={totalWeeklySlots} icon="🗓️" />
          <MiniStat label={`Batches with ${DAY_SHORT[today] ?? 'Today'}'s Classes`} value={batchesWithTodayClasses} icon="📅" highlight />
          <MiniStat label="Live Right Now" value={liveSlots.length} icon="🔴" highlight={liveSlots.length > 0} />
        </div>
      )}

      {/* ══════════════ OVERVIEW: All Batch Cards ══════════════ */}
      {!selectedBatch && (
        <>
          {loading ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[...Array(6)].map((_,i) => <div key={i} className="h-48 bg-gray-100 rounded-2xl animate-pulse" />)}
            </div>
          ) : batches.length === 0 ? (
            <div className="text-center py-20 bg-white rounded-2xl border border-gray-200">
              <p className="text-4xl mb-3">📭</p>
              <p className="text-gray-500 font-medium">No active batches found</p>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {batches.map(batch => {
                const bSlots = slotsByBatch[batch.id] ?? []
                const todaySlots = bSlots.filter(s => s.day_of_week === today)
                  .sort((a,b) => a.start_time.localeCompare(b.start_time))
                const hasConflict = (conflictsByBatch[batch.id]?.size ?? 0) > 0
                const liveNow = bSlots.filter(s => s.day_of_week === today && isNowInSlot(s))
                const isHovered = hoveredBatch === batch.id

                return (
                  <div
                    key={batch.id}
                    className="relative group"
                    onMouseEnter={() => {
                      if (hoverTimer.current) clearTimeout(hoverTimer.current)
                      hoverTimer.current = setTimeout(() => setHoveredBatch(batch.id), 300)
                    }}
                    onMouseLeave={() => {
                      if (hoverTimer.current) clearTimeout(hoverTimer.current)
                      setHoveredBatch(null)
                    }}
                  >
                    {/* ── Batch card ── */}
                    <div
                      onClick={() => setSelectedBatch(batch.id)}
                      className="bg-white border border-gray-200 rounded-2xl p-5 cursor-pointer hover:border-blue-400 hover:shadow-md transition-all duration-200 space-y-3 h-full"
                    >
                      {/* Card header */}
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="font-bold text-gray-900 text-base leading-tight">{batch.name}</h3>
                          <p className="text-xs text-gray-400 mt-0.5">{bSlots.length} weekly slot{bSlots.length !== 1 ? 's' : ''}</p>
                        </div>
                        <div className="flex gap-1.5 flex-wrap justify-end">
                          {liveNow.length > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-100 text-green-700 text-[10px] font-semibold rounded-full border border-green-200 animate-pulse">
                              🟢 LIVE
                            </span>
                          )}
                          {todaySlots.length > 0 && liveNow.length === 0 && (
                            <span className="inline-flex items-center px-2 py-0.5 bg-blue-50 text-blue-700 text-[10px] font-semibold rounded-full border border-blue-200">
                              📅 Today
                            </span>
                          )}
                          {hasConflict && (
                            <span className="inline-flex items-center px-2 py-0.5 bg-red-50 text-red-600 text-[10px] font-semibold rounded-full border border-red-200">
                              ⚠️ Conflict
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Today's schedule */}
                      <div>
                        <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1.5">Today — {today}</p>
                        {todaySlots.length === 0 ? (
                          <p className="text-xs text-gray-300 italic">No classes today</p>
                        ) : (
                          <div className="space-y-1.5">
                            {todaySlots.slice(0,4).map(s => {
                              const c = subjectColor(s.subject)
                              const live = isNowInSlot(s)
                              return (
                                <div key={s.id} className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs ${
                                  live ? 'bg-green-50 border-green-200' : `${c.bg} ${c.border}`
                                }`}>
                                  <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${live ? 'bg-green-500 animate-pulse' : c.dot}`} />
                                  <span className={`font-semibold ${live ? 'text-green-800' : c.text}`}>{s.subject}</span>
                                  <span className="text-gray-400 ml-auto font-mono text-[10px]">{fmt(s.start_time)}–{fmt(s.end_time)}</span>
                                </div>
                              )
                            })}
                            {todaySlots.length > 4 && (
                              <p className="text-[10px] text-gray-400 pl-1">+{todaySlots.length - 4} more</p>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="pt-1 border-t border-gray-100 flex items-center justify-between">
                        <span className="text-xs text-gray-400">Hover for full week · Click to edit</span>
                        <span className="text-xs text-blue-600 font-medium group-hover:underline">Open →</span>
                      </div>
                    </div>

                    {/* ── Hover weekly timetable popup ── */}
                    {isHovered && (
                      <div
                        className="absolute left-0 top-full mt-2 z-40 bg-white border border-gray-200 rounded-2xl shadow-2xl p-0 overflow-hidden"
                        style={{ minWidth: 680 }}
                      >
                        <div className="bg-gray-900 px-5 py-3 flex items-center justify-between">
                          <p className="text-white font-bold text-sm">{batch.name} — Weekly Timetable</p>
                          <p className="text-gray-400 text-xs">{bSlots.length} total slots</p>
                        </div>
                        <div className="overflow-x-auto">
                          <WeeklyGrid slots={bSlots} today={today} readonly />
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}

      {/* ══════════════ EDIT VIEW: Full Weekly Grid ══════════════ */}
      {selectedBatch && (
        <div className="space-y-5">

          {/* conflict warning */}
          {selectedConflicts.size > 0 && (
            <div className="flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-xl px-5 py-3">
              <span className="text-lg">⚠️</span>
              <p className="text-sm text-amber-800 font-medium">
                {selectedConflicts.size} slot{selectedConflicts.size !== 1 ? 's have' : ' has'} overlapping times — please review and fix
              </p>
            </div>
          )}

          {/* ── Inline add/edit form ── */}
          {showForm && (
            <div className="bg-white border border-blue-200 rounded-2xl p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-gray-900">
                  {editSlot ? `✏️ Edit Slot — ${editSlot.subject} (${editSlot.day_of_week})` : `➕ Add New Slot — ${form.day_of_week}`}
                </h2>
                <button onClick={() => { setShowForm(false); setEditSlot(null) }} className="text-gray-400 hover:text-gray-600 text-xl">✕</button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1">Day</label>
                  <select value={form.day_of_week} onChange={e => setForm(p => ({...p, day_of_week: e.target.value}))} className={INPUT}>
                    {DAYS.map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1">Start</label>
                  <input type="time" value={form.start_time} onChange={e => setForm(p => ({...p,start_time:e.target.value}))} className={INPUT} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1">End</label>
                  <input type="time" value={form.end_time} onChange={e => setForm(p => ({...p,end_time:e.target.value}))} className={INPUT} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1">Subject *</label>
                  <input type="text" value={form.subject} onChange={e => setForm(p => ({...p,subject:e.target.value}))} placeholder="e.g. Physics" className={INPUT} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1">Faculty</label>
                  <input type="text" value={form.faculty_name} onChange={e => setForm(p => ({...p,faculty_name:e.target.value}))} placeholder="Optional" className={INPUT} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1">Room</label>
                  <input type="text" value={form.room} onChange={e => setForm(p => ({...p,room:e.target.value}))} placeholder="e.g. R-12" className={INPUT} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1">Notes (optional)</label>
                  <input type="text" value={form.notes} onChange={e => setForm(p => ({...p,notes:e.target.value}))} placeholder="Any special note…" className={INPUT} />
                </div>
                <div className="flex items-center gap-3 pt-5">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={form.is_active} onChange={e => setForm(p => ({...p,is_active:e.target.checked}))}
                      className="rounded border-gray-300 text-blue-600" />
                    <span className="text-sm text-gray-700">Active slot</span>
                  </label>
                </div>
              </div>
              <div className="flex gap-3 pt-1">
                <button onClick={handleSave} disabled={saving}
                  className="px-5 py-2 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 disabled:opacity-60 transition">
                  {saving ? 'Saving…' : editSlot ? 'Update Slot' : 'Add Slot'}
                </button>
                <button onClick={() => { setShowForm(false); setEditSlot(null) }}
                  className="px-4 py-2 text-sm text-gray-500 bg-gray-100 rounded-lg hover:bg-gray-200">Cancel</button>
              </div>
            </div>
          )}

          {/* ── Full weekly grid table ── */}
          {loading ? (
            <div className="h-64 bg-gray-100 rounded-2xl animate-pulse" />
          ) : (
            <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm">
              {/* table header */}
              <div className="bg-gray-900 px-5 py-4 flex items-center justify-between">
                <div>
                  <p className="text-white font-bold text-base">{selectedBatchName}</p>
                  <p className="text-gray-400 text-xs mt-0.5">Weekly Timetable — {selectedSlots.length} total slots</p>
                </div>
                <button onClick={() => openCreate(today)}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition">
                  + Add Slot
                </button>
              </div>

              <WeeklyGrid
                slots={selectedSlots}
                today={today}
                conflicts={selectedConflicts}
                onEdit={openEdit}
                onDelete={handleDelete}
                onAddSlot={openCreate}
                deleting={deleting}
              />
            </div>
          )}

          {/* ── Day-by-day detail below grid ── */}
          <div className="space-y-3">
            {DAYS.map(day => {
              const daySlots = byDay[day]
              const isToday = day === today
              return (
                <div key={day} className={`bg-white border rounded-xl overflow-hidden ${
                  isToday ? 'border-blue-300 shadow-sm' : 'border-gray-200'
                }`}>
                  <div className={`px-5 py-3 flex items-center justify-between border-b ${
                    isToday ? 'bg-blue-50 border-blue-200' : 'bg-gray-50 border-gray-100'
                  }`}>
                    <div className="flex items-center gap-2">
                      <p className={`text-sm font-semibold ${ isToday ? 'text-blue-800' : 'text-gray-700'}`}>
                        {day} {isToday && <span className="text-xs font-normal text-blue-500">(Today)</span>}
                      </p>
                      <span className="text-xs text-gray-400">{daySlots.length} slot{daySlots.length !== 1 ? 's' : ''}</span>
                    </div>
                    <button
                      onClick={() => openCreate(day)}
                      className="text-xs text-blue-600 border border-blue-200 px-2.5 py-1 rounded-lg hover:bg-blue-50 transition">
                      + Add
                    </button>
                  </div>
                  {daySlots.length === 0 ? (
                    <p className="text-xs text-gray-300 px-5 py-4 italic">No classes scheduled</p>
                  ) : (
                    <div className="divide-y divide-gray-50">
                      {daySlots.map(s => {
                        const c = subjectColor(s.subject)
                        const live = isToday && isNowInSlot(s)
                        const conflict = selectedConflicts.has(s.id)
                        return (
                          <div key={s.id} className={`flex items-center justify-between px-5 py-3 ${
                            live ? 'bg-green-50' : conflict ? 'bg-red-50' : ''
                          }`}>
                            <div className="flex items-center gap-3">
                              <div className={`w-1 h-10 rounded-full flex-shrink-0 ${c.dot}`} />
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-semibold text-gray-900">{s.subject}</span>
                                  {live && <span className="text-[10px] bg-green-100 text-green-700 border border-green-200 px-1.5 py-0.5 rounded-full font-semibold animate-pulse">LIVE</span>}
                                  {conflict && <span className="text-[10px] bg-red-100 text-red-600 border border-red-200 px-1.5 py-0.5 rounded-full font-semibold">CONFLICT</span>}
                                </div>
                                <p className="text-xs text-gray-400">
                                  <span className="font-mono">{fmt(s.start_time)} – {fmt(s.end_time)}</span>
                                  {s.faculty_name && <span className="ml-2">· {s.faculty_name}</span>}
                                  {s.room && <span className="ml-2">· {s.room}</span>}
                                </p>
                              </div>
                            </div>
                            <div className="flex gap-2">
                              <button
                                onClick={() => openEdit(s)}
                                className="text-xs text-blue-600 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-lg hover:bg-blue-100 transition">✏️ Edit</button>
                              <button
                                onClick={() => handleDelete(s.id)}
                                disabled={deleting === s.id}
                                className="text-xs text-red-500 bg-red-50 border border-red-200 px-2.5 py-1 rounded-lg hover:bg-red-100 transition disabled:opacity-50">
                                {deleting === s.id ? '…' : '🗑'}
                              </button>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

/* ════════════════════════════════════════════════════════════════
   WeeklyGrid — the visual table (Time × Day)
   ════════════════════════════════════════════════════════════════ */
function WeeklyGrid({
  slots, today, conflicts = new Set(), onEdit, onDelete, onAddSlot, deleting, readonly = false,
}: {
  slots: Slot[]
  today: string
  conflicts?: Set<string>
  onEdit?: (s: Slot) => void
  onDelete?: (id: string) => void
  onAddSlot?: (day: string) => void
  deleting?: string | null
  readonly?: boolean
}) {
  /* Collect unique time blocks sorted */
  const timeBlocks = useMemo(() => {
    const set = new Set<string>()
    slots.forEach(s => set.add(`${s.start_time.slice(0,5)}-${s.end_time.slice(0,5)}`))
    return [...set].sort()
  }, [slots])

  if (slots.length === 0) {
    return (
      <div className="text-center py-12 text-gray-400 text-sm">
        No slots yet. Click "+ Add Slot" to get started.
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs border-collapse">
        <thead>
          <tr className="bg-gray-50">
            <th className="border border-gray-200 px-3 py-2.5 text-left text-gray-500 font-semibold w-28">Time</th>
            {DAYS.map(d => (
              <th key={d} className={`border border-gray-200 px-3 py-2.5 text-center font-semibold ${
                d === today ? 'bg-blue-600 text-white' : 'text-gray-600'
              }`}>
                <div>{DAY_SHORT[d]}</div>
                {d === today && <div className="text-[9px] font-normal opacity-80">Today</div>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {timeBlocks.map(tb => {
            const [start, end] = tb.split('-')
            return (
              <tr key={tb} className="hover:bg-gray-50 transition">
                <td className="border border-gray-200 px-3 py-2 font-mono text-gray-500 whitespace-nowrap bg-gray-50">
                  <div>{start}</div>
                  <div className="text-gray-400">{end}</div>
                </td>
                {DAYS.map(day => {
                  const cellSlots = slots.filter(s =>
                    s.day_of_week === day &&
                    s.start_time.slice(0,5) === start &&
                    s.end_time.slice(0,5) === end
                  )
                  const isToday = day === today
                  return (
                    <td key={day} className={`border border-gray-200 px-2 py-1.5 align-top ${
                      isToday ? 'bg-blue-50/40' : ''
                    }`}>
                      {cellSlots.length === 0 ? (
                        !readonly && onAddSlot ? (
                          <button
                            onClick={() => onAddSlot(day)}
                            className="w-full h-8 text-gray-200 hover:text-blue-400 hover:bg-blue-50 rounded transition text-lg">+</button>
                        ) : null
                      ) : (
                        <div className="space-y-1">
                          {cellSlots.map(s => {
                            const c = subjectColor(s.subject)
                            const conflict = conflicts.has(s.id)
                            const live = isToday && isNowInSlot(s)
                            return (
                              <div key={s.id} className={`rounded-lg px-2 py-1.5 border ${
                                live ? 'bg-green-100 border-green-300' :
                                conflict ? 'bg-red-100 border-red-300' :
                                `${c.bg} ${c.border}`
                              }`}>
                                <div className={`font-semibold truncate ${
                                  live ? 'text-green-800' : conflict ? 'text-red-700' : c.text
                                }`}>
                                  {live && <span className="mr-1">🟢</span>}
                                  {conflict && <span className="mr-1">⚠️</span>}
                                  {s.subject}
                                </div>
                                {s.faculty_name && <div className="text-gray-500 truncate">{s.faculty_name}</div>}
                                {s.room && <div className="text-gray-400">{s.room}</div>}
                                {!readonly && (
                                  <div className="flex gap-1 mt-1">
                                    <button onClick={() => onEdit?.(s)}
                                      className="text-blue-500 hover:text-blue-700 text-[10px] underline">Edit</button>
                                    <span className="text-gray-300">·</span>
                                    <button onClick={() => onDelete?.(s.id)}
                                      className="text-red-400 hover:text-red-600 text-[10px] underline">
                                      {deleting === s.id ? '…' : 'Del'}
                                    </button>
                                  </div>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

/* ── Mini stat card ── */
function MiniStat({ label, value, icon, highlight }: {
  label: string; value: number; icon: string; highlight?: boolean
}) {
  return (
    <div className={`rounded-xl border p-4 flex items-center gap-3 ${
      highlight && value > 0 ? 'bg-blue-50 border-blue-200' : 'bg-white border-gray-200'
    }`}>
      <span className="text-xl">{icon}</span>
      <div>
        <p className={`text-xl font-bold tabular-nums ${
          highlight && value > 0 ? 'text-blue-700' : 'text-gray-900'
        }`}>{value}</p>
        <p className="text-xs text-gray-500">{label}</p>
      </div>
    </div>
  )
}
