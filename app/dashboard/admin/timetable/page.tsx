// app/dashboard/admin/timetable/page.tsx
'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()
const DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']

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

export default function TimetablePage() {
  const [batches, setBatches] = useState<Batch[]>([])
  const [selectedBatch, setSelectedBatch] = useState('')
  const [slots, setSlots] = useState<Slot[]>([])
  const [loading, setLoading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editSlot, setEditSlot] = useState<Slot | null>(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    supabase.from('batches').select('id, name').eq('is_active', true).order('name')
      .then(({ data }) => setBatches(data ?? []))
  }, [])

  const loadSlots = useCallback(async () => {
    if (!selectedBatch) return
    setLoading(true)
    const { data } = await supabase
      .from('timetables')
      .select('*')
      .eq('batch_id', selectedBatch)
      .eq('is_active', true)
      .order('day_of_week')
      .order('start_time')
    setSlots(data ?? [])
    setLoading(false)
  }, [selectedBatch])

  useEffect(() => { loadSlots() }, [loadSlots])

  function openCreate() {
    setEditSlot(null)
    setForm(EMPTY_FORM)
    setShowForm(true)
    setError('')
  }

  function openEdit(s: Slot) {
    setEditSlot(s)
    setForm({
      day_of_week: s.day_of_week,
      start_time: s.start_time.slice(0, 5),
      end_time: s.end_time.slice(0, 5),
      subject: s.subject,
      faculty_name: s.faculty_name ?? '',
      room: s.room ?? '',
      notes: s.notes ?? '',
      is_active: s.is_active,
    })
    setShowForm(true)
    setError('')
  }

  async function handleSave() {
    if (!form.subject.trim()) { setError('Subject is required.'); return }
    if (form.start_time >= form.end_time) { setError('End time must be after start time.'); return }
    setSaving(true)
    setError('')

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
    if (!res.ok) { setError(result.error); setSaving(false); return }

    setShowForm(false)
    setSuccess(editSlot ? 'Slot updated.' : 'Slot added.')
    setTimeout(() => setSuccess(''), 3000)
    loadSlots()
    setSaving(false)
  }

  async function handleDelete(slotId: string) {
    if (!confirm('Delete this slot?')) return
    await fetch('/api/admin/manage-timetable', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ action: 'delete', slotId }),
    })
    loadSlots()
  }

  const byDay = DAYS.reduce((acc, d) => {
    acc[d] = slots.filter(s => s.day_of_week === d)
    return acc
  }, {} as Record<string, Slot[]>)

  return (
    <div className="space-y-5 max-w-5xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Timetable</h1>
          <p className="text-sm text-gray-500 mt-0.5">Manage class schedules per batch</p>
        </div>
        {selectedBatch && (
          <button onClick={openCreate} className="px-4 py-2 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition">
            + Add Slot
          </button>
        )}
      </div>

      {/* Batch selector */}
      <div className="bg-white border border-gray-200 rounded-xl px-5 py-4">
        <label className="block text-sm font-medium text-gray-700 mb-1">Select Batch</label>
        <select value={selectedBatch} onChange={e => setSelectedBatch(e.target.value)} className={INPUT + ' max-w-xs'}>
          <option value="">Select batch…</option>
          {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </div>

      {error && <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">{error}</div>}
      {success && <div className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-4 py-3">✅ {success}</div>}

      {/* Add/Edit form */}
      {showForm && (
        <div className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">{editSlot ? 'Edit Slot' : 'New Slot'}</h2>
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Day</label>
              <select value={form.day_of_week} onChange={e => setForm(p => ({ ...p, day_of_week: e.target.value }))} className={INPUT}>
                {DAYS.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Start Time</label>
              <input type="time" value={form.start_time} onChange={e => setForm(p => ({ ...p, start_time: e.target.value }))} className={INPUT} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">End Time</label>
              <input type="time" value={form.end_time} onChange={e => setForm(p => ({ ...p, end_time: e.target.value }))} className={INPUT} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Subject *</label>
              <input type="text" value={form.subject} onChange={e => setForm(p => ({ ...p, subject: e.target.value }))} placeholder="e.g. Physics" className={INPUT} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Faculty Name</label>
              <input type="text" value={form.faculty_name} onChange={e => setForm(p => ({ ...p, faculty_name: e.target.value }))} placeholder="Optional" className={INPUT} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Room</label>
              <input type="text" value={form.room} onChange={e => setForm(p => ({ ...p, room: e.target.value }))} placeholder="e.g. Room 12" className={INPUT} />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
            <input type="text" value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} className={INPUT} />
          </div>
          <div className="flex gap-3 pt-2">
            <button onClick={handleSave} disabled={saving} className="px-5 py-2 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 disabled:opacity-60 transition">
              {saving ? 'Saving…' : editSlot ? 'Update Slot' : 'Add Slot'}
            </button>
            <button onClick={() => setShowForm(false)} className="px-5 py-2 text-sm text-gray-500 hover:text-gray-700">Cancel</button>
          </div>
        </div>
      )}

      {/* Timetable grid */}
      {!selectedBatch ? (
        <div className="text-center py-16 bg-white rounded-xl border border-gray-200">
          <p className="text-4xl mb-3">🗓️</p>
          <p className="text-gray-500 text-sm font-medium">Select a batch to view timetable</p>
        </div>
      ) : loading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-20 bg-gray-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {DAYS.map(day => (
            <div key={day} className="bg-white border border-gray-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3 bg-gray-50 border-b border-gray-100 flex items-center justify-between">
                <p className="text-sm font-semibold text-gray-700">{day}</p>
                <span className="text-xs text-gray-400">{byDay[day].length} slot{byDay[day].length !== 1 ? 's' : ''}</span>
              </div>
              {byDay[day].length === 0 ? (
                <p className="text-xs text-gray-300 px-5 py-4">No classes</p>
              ) : (
                <div className="divide-y divide-gray-50">
                  {byDay[day].map(s => (
                    <div key={s.id} className="flex items-center justify-between px-5 py-3">
                      <div className="flex items-center gap-4">
                        <span className="text-xs font-mono text-gray-500 w-28 flex-shrink-0">
                          {s.start_time.slice(0,5)} – {s.end_time.slice(0,5)}
                        </span>
                        <div>
                          <p className="text-sm font-semibold text-gray-900">{s.subject}</p>
                          <p className="text-xs text-gray-400">
                            {s.faculty_name && <span className="mr-2">{s.faculty_name}</span>}
                            {s.room && <span>{s.room}</span>}
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => openEdit(s)} className="text-xs text-blue-600 hover:underline">Edit</button>
                        <button onClick={() => handleDelete(s.id)} className="text-xs text-red-400 hover:text-red-600">Delete</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

const INPUT = `w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white transition`