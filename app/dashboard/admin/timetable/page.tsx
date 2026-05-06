'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()
const INPUT = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 transition bg-white'
const LABEL = 'block text-sm font-medium text-gray-700 mb-1'

const DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']

type Batch = { id: string; name: string }
type Slot = {
  id: string; batch_id: string; day_of_week: string
  start_time: string; end_time: string; subject: string
  faculty_name: string; room: string; is_active: boolean
}

const EMPTY = {
  batch_id: '', day_of_week: 'Monday', start_time: '', end_time: '',
  subject: '', faculty_name: '', room: ''
}

export default function TimetablePage() {
  const [batches, setBatches] = useState<Batch[]>([])
  const [selectedBatch, setSelectedBatch] = useState('')
  const [slots, setSlots] = useState<Slot[]>([])
  const [loading, setLoading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)

  useEffect(() => {
    supabase.from('batches').select('id,name').eq('is_active',true).order('name')
      .then(({ data }) => {
        setBatches(data ?? [])
        if (data && data.length > 0) setSelectedBatch(data[0].id)
      })
  }, [])

  useEffect(() => {
    if (!selectedBatch) return
    setLoading(true)
    supabase.from('timetables')
      .select('*')
      .eq('batch_id', selectedBatch)
      .eq('is_active', true)
      .order('start_time')
      .then(({ data }) => { setSlots(data ?? []); setLoading(false) })
  }, [selectedBatch])

  function set(k: string, v: string) { setForm(p => ({ ...p, [k]: v })) }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!selectedBatch || !form.start_time || !form.end_time || !form.subject.trim()) {
      setError('Day, start time, end time and subject are required.'); return
    }
    if (form.start_time >= form.end_time) {
      setError('End time must be after start time.'); return
    }
    setSaving(true); setError('')
    const { error } = await supabase.from('timetables').insert({
      batch_id: selectedBatch,
      day_of_week: form.day_of_week,
      start_time: form.start_time,
      end_time: form.end_time,
      subject: form.subject.trim(),
      faculty_name: form.faculty_name.trim() || null,
      room: form.room.trim() || null,
      is_active: true,
    })
    if (error) { setError(error.message); setSaving(false); return }

    // Reload slots
    const { data } = await supabase.from('timetables').select('*')
      .eq('batch_id', selectedBatch).eq('is_active', true).order('start_time')
    setSlots(data ?? [])
    setForm(p => ({ ...EMPTY, day_of_week: p.day_of_week }))
    setShowForm(false)
    setSaving(false)
  }

  async function handleDelete(id: string) {
    setDeletingId(id)
    await supabase.from('timetables').update({ is_active: false }).eq('id', id)
    setSlots(prev => prev.filter(s => s.id !== id))
    setDeletingId(null)
  }

  // Group slots by day
  const byDay = DAYS.reduce((acc, day) => {
    acc[day] = slots.filter(s => s.day_of_week === day)
    return acc
  }, {} as Record<string, Slot[]>)

  const activeDays = DAYS.filter(d => byDay[d].length > 0)

  return (
    <div className="space-y-5 max-w-5xl mx-auto">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Timetable</h1>
          <p className="text-sm text-gray-500 mt-0.5">Manage weekly schedule per batch</p>
        </div>
        <button
          onClick={() => { setShowForm(p => !p); setError('') }}
          className="px-4 py-2 bg-blue-700 text-white text-sm font-medium rounded-lg hover:bg-blue-800 transition"
        >
          {showForm ? 'Cancel' : '+ Add Slot'}
        </button>
      </div>

      {/* Batch selector */}
      <div className="flex items-center gap-3 flex-wrap">
        {batches.map(b => (
          <button
            key={b.id}
            onClick={() => setSelectedBatch(b.id)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium border transition
              ${selectedBatch === b.id
                ? 'bg-blue-700 text-white border-blue-700'
                : 'bg-white text-gray-600 border-gray-300 hover:border-blue-400'}`}
          >
            {b.name}
          </button>
        ))}
      </div>

      {/* Add slot form */}
      {showForm && (
        <form onSubmit={handleCreate}
          className="bg-white border border-blue-200 rounded-xl px-6 py-5 space-y-4">
          <p className="text-sm font-semibold text-gray-700">New Timetable Slot</p>
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className={LABEL}>Day *</label>
              <select value={form.day_of_week} onChange={e => set('day_of_week', e.target.value)} className={INPUT}>
                {DAYS.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className={LABEL}>Start Time *</label>
              <input type="time" value={form.start_time} onChange={e => set('start_time', e.target.value)} className={INPUT} />
            </div>
            <div>
              <label className={LABEL}>End Time *</label>
              <input type="time" value={form.end_time} onChange={e => set('end_time', e.target.value)} className={INPUT} />
            </div>
            <div>
              <label className={LABEL}>Subject *</label>
              <input value={form.subject} onChange={e => set('subject', e.target.value)}
                placeholder="e.g. Physics" className={INPUT} />
            </div>
            <div>
              <label className={LABEL}>Faculty <span className="text-gray-400 font-normal">(optional)</span></label>
              <input value={form.faculty_name} onChange={e => set('faculty_name', e.target.value)}
                placeholder="e.g. Mr. Sharma" className={INPUT} />
            </div>
            <div>
              <label className={LABEL}>Room <span className="text-gray-400 font-normal">(optional)</span></label>
              <input value={form.room} onChange={e => set('room', e.target.value)}
                placeholder="e.g. Room 3A" className={INPUT} />
            </div>
          </div>
          {error && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
          <div className="flex gap-3">
            <button type="submit" disabled={saving}
              className="px-4 py-2 bg-blue-700 text-white text-sm font-medium rounded-lg hover:bg-blue-800 disabled:opacity-50 transition">
              {saving ? 'Adding…' : 'Add Slot'}
            </button>
            <button type="button" onClick={() => { setShowForm(false); setError('') }}
              className="px-4 py-2 text-sm text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50 transition">
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Timetable grid */}
      {loading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_,i) => (
            <div key={i} className="h-24 bg-white border border-gray-200 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : activeDays.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl px-5 py-14 text-center">
          <p className="text-gray-400 text-sm">No slots added yet for this batch.</p>
          <p className="text-gray-300 text-xs mt-1">Click "+ Add Slot" to get started.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {activeDays.map(day => (
            <div key={day} className="bg-white border border-gray-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3 bg-gray-50 border-b border-gray-100">
                <h3 className="text-sm font-semibold text-gray-700">{day}</h3>
              </div>
              <div className="divide-y divide-gray-50">
                {byDay[day]
                  .sort((a,b) => a.start_time.localeCompare(b.start_time))
                  .map(slot => (
                  <div key={slot.id}
                    className="flex items-center gap-4 px-5 py-3 hover:bg-gray-50 transition-colors">
                    {/* Time */}
                    <div className="flex-shrink-0 text-center w-24">
                      <p className="text-xs font-semibold text-gray-700 tabular-nums">
                        {slot.start_time.slice(0,5)}
                      </p>
                      <p className="text-xs text-gray-400 tabular-nums">
                        {slot.end_time.slice(0,5)}
                      </p>
                    </div>

                    {/* Color bar */}
                    <div className="w-1 h-10 rounded-full bg-blue-300 flex-shrink-0" />

                    {/* Details */}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-gray-900">{slot.subject}</p>
                      <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                        {slot.faculty_name && (
                          <span className="text-xs text-gray-400">👤 {slot.faculty_name}</span>
                        )}
                        {slot.room && (
                          <span className="text-xs text-gray-400">📍 {slot.room}</span>
                        )}
                      </div>
                    </div>

                    {/* Delete */}
                    <button
                      onClick={() => handleDelete(slot.id)}
                      disabled={deletingId === slot.id}
                      className="text-xs text-red-400 hover:text-red-600 hover:underline disabled:opacity-40 flex-shrink-0 transition"
                    >
                      {deletingId === slot.id ? '…' : 'Remove'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}