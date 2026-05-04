'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

type Batch = { id: string; name: string | null }
type TimetableEntry = {
  id: string
  batch_id: string
  day_of_week: string
  start_time: string
  end_time: string
  subject: string | null
  room: string | null
  notes: string | null
  is_active: boolean
}

export default function AdminTimetablePage() {
  const [batches, setBatches] = useState<Batch[]>([])
  const [entries, setEntries] = useState<TimetableEntry[]>([])
  const [selectedBatch, setSelectedBatch] = useState('')
  const [form, setForm] = useState({ day_of_week: 'Monday', start_time: '', end_time: '', subject: '', room: '', notes: '' })
  const [editId, setEditId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase.from('batches').select('id, name').eq('is_active', true).order('name')
      setBatches((data ?? []) as Batch[])
    }
    load()
  }, [])

  useEffect(() => {
    if (!selectedBatch) { setEntries([]); return }
    const load = async () => {
      setLoading(true)
      const { data } = await supabase
        .from('timetables')
        .select('id, batch_id, day_of_week, start_time, end_time, subject, room, notes, is_active')
        .eq('batch_id', selectedBatch)
        .eq('is_active', true)
        .order('day_of_week')
      setEntries((data ?? []) as TimetableEntry[])
      setLoading(false)
    }
    load()
  }, [selectedBatch])

  const set = (key: string, val: string) => setForm(f => ({ ...f, [key]: val }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedBatch) { setMessage('Select a batch first.'); return }
    if (!form.start_time || !form.end_time) { setMessage('Start and end time are required.'); return }
    setSaving(true); setMessage('')

    const payload = {
      batch_id: selectedBatch,
      day_of_week: form.day_of_week,
      start_time: form.start_time,
      end_time: form.end_time,
      subject: form.subject.trim() || null,
      room: form.room.trim() || null,
      notes: form.notes.trim() || null,
      is_active: true,
    }

    const { error } = editId
      ? await supabase.from('timetables').update(payload).eq('id', editId)
      : await supabase.from('timetables').insert(payload)

    setSaving(false)
    if (error) { setMessage(error.message); return }

    setEditId(null)
    setForm({ day_of_week: 'Monday', start_time: '', end_time: '', subject: '', room: '', notes: '' })
    setMessage(editId ? 'Entry updated!' : 'Entry added!')

    const { data } = await supabase
      .from('timetables')
      .select('id, batch_id, day_of_week, start_time, end_time, subject, room, notes, is_active')
      .eq('batch_id', selectedBatch)
      .eq('is_active', true)
      .order('day_of_week')
    setEntries((data ?? []) as TimetableEntry[])
  }

  const deleteEntry = async (id: string) => {
    if (!window.confirm('Delete this timetable entry?')) return
    await supabase.from('timetables').update({ is_active: false }).eq('id', id)
    setEntries(prev => prev.filter(e => e.id !== id))
  }

  const startEdit = (entry: TimetableEntry) => {
    setEditId(entry.id)
    setForm({
      day_of_week: entry.day_of_week,
      start_time: entry.start_time,
      end_time: entry.end_time,
      subject: entry.subject ?? '',
      room: entry.room ?? '',
      notes: entry.notes ?? '',
    })
  }

  const grouped = DAYS.reduce<Record<string, TimetableEntry[]>>((acc, day) => {
    acc[day] = entries.filter(e => e.day_of_week === day)
    return acc
  }, {})

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-800 mb-6">Timetable</h1>

      <div className="mb-4">
        <label className="block text-sm font-medium text-gray-700 mb-1">Select Batch</label>
        <select value={selectedBatch} onChange={e => setSelectedBatch(e.target.value)}
          className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500">
          <option value="">— Select Batch —</option>
          {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-gray-200 p-5 mb-8 space-y-4">
        <h2 className="font-semibold text-gray-700">{editId ? 'Edit Entry' : 'Add Timetable Entry'}</h2>

        {message && (
          <p className={`text-sm px-3 py-2 rounded-lg ${message.includes('!') ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'}`}>
            {message}
          </p>
        )}

        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Day *</label>
            <select value={form.day_of_week} onChange={e => set('day_of_week', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500">
              {DAYS.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Start Time *</label>
            <input type="time" value={form.start_time} onChange={e => set('start_time', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">End Time *</label>
            <input type="time" value={form.end_time} onChange={e => set('end_time', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Subject</label>
            <input value={form.subject} onChange={e => set('subject', e.target.value)} placeholder="e.g. Physics"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Room</label>
            <input value={form.room} onChange={e => set('room', e.target.value)} placeholder="e.g. Room 3"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
            <input value={form.notes} onChange={e => set('notes', e.target.value)} placeholder="Optional"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>
        </div>

        <div className="flex gap-3">
          <button type="submit" disabled={saving}
            className="bg-teal-600 text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-teal-700 disabled:opacity-50 transition">
            {saving ? 'Saving...' : editId ? 'Update Entry' : 'Add Entry'}
          </button>
          {editId && (
            <button type="button" onClick={() => { setEditId(null); setForm({ day_of_week: 'Monday', start_time: '', end_time: '', subject: '', room: '', notes: '' }) }}
              className="px-5 py-2 rounded-lg border border-gray-300 text-sm text-gray-600 hover:bg-gray-50 transition">
              Cancel
            </button>
          )}
        </div>
      </form>

      {loading ? (
        <div className="space-y-3">{[...Array(3)].map((_, i) => <div key={i} className="h-16 bg-gray-100 rounded-xl animate-pulse" />)}</div>
      ) : selectedBatch && (
        <div className="space-y-4">
          {DAYS.map(day => grouped[day].length > 0 && (
            <div key={day} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <div className="bg-teal-50 px-4 py-2 text-sm font-semibold text-teal-700">{day}</div>
              <ul className="divide-y divide-gray-100">
                {grouped[day].map(entry => (
                  <li key={entry.id} className="px-4 py-3 flex justify-between items-center">
                    <div>
                      <p className="text-sm font-medium text-gray-800">
                        {entry.start_time} – {entry.end_time}
                        {entry.subject && <span className="ml-2 text-teal-600">· {entry.subject}</span>}
                      </p>
                      {(entry.room || entry.notes) && (
                        <p className="text-xs text-gray-400 mt-0.5">
                          {entry.room && `Room: ${entry.room}`}
                          {entry.room && entry.notes && ' · '}
                          {entry.notes}
                        </p>
                      )}
                    </div>
                    <div className="flex gap-3 text-sm">
                      <button onClick={() => startEdit(entry)} className="text-teal-600 hover:underline">Edit</button>
                      <button onClick={() => deleteEntry(entry.id)} className="text-red-400 hover:text-red-600">Delete</button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}