'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type Batch = { id: string; name: string | null }
type Student = { id: string; name: string | null }
type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE'

export default function AdminAttendancePage() {
  const [batches, setBatches] = useState<Batch[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [selectedBatch, setSelectedBatch] = useState('')
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0])
  const [subject, setSubject] = useState('')
  const [attendance, setAttendance] = useState<Record<string, AttendanceStatus>>({})
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [loadingStudents, setLoadingStudents] = useState(false)

  useEffect(() => {
    const loadBatches = async () => {
      const { data } = await supabase.from('batches').select('id, name').eq('is_active', true).order('name')
      setBatches((data ?? []) as Batch[])
    }
    loadBatches()
  }, [])

  useEffect(() => {
    if (!selectedBatch) { setStudents([]); return }
    const loadStudents = async () => {
      setLoadingStudents(true)
      const { data } = await supabase
        .from('students')
        .select('id, name')
        .eq('batch_id', selectedBatch)
        .eq('is_active', true)
        .order('name')
      const rows = (data ?? []) as Student[]
      setStudents(rows)
      const init: Record<string, AttendanceStatus> = {}
      rows.forEach(s => { init[s.id] = 'PRESENT' })
      setAttendance(init)
      setLoadingStudents(false)
    }
    loadStudents()
  }, [selectedBatch])

  const setStatus = (studentId: string, status: AttendanceStatus) => {
    setAttendance(prev => ({ ...prev, [studentId]: status }))
  }

  const handleSave = async () => {
    if (!selectedBatch || !date) { setMessage('Select a batch and date first.'); return }
    if (students.length === 0) { setMessage('No students in this batch.'); return }

    setSaving(true); setMessage('')

    const res = await fetch('/api/admin/save-attendance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        batch_id: selectedBatch,
        date,
        subject: subject.trim() || null,
        records: students.map(s => ({
          student_id: s.id,
          status: attendance[s.id] ?? 'PRESENT',
        })),
      }),
    })

    const json = await res.json()
    setSaving(false)
    setMessage(res.ok ? 'Attendance saved successfully!' : (json.error ?? 'Failed to save attendance.'))
  }

  const statusColors: Record<AttendanceStatus, string> = {
    PRESENT: 'bg-green-100 text-green-700 border-green-300',
    ABSENT: 'bg-red-100 text-red-700 border-red-300',
    LATE: 'bg-yellow-100 text-yellow-700 border-yellow-300',
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-800 mb-6">Save Attendance</h1>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-800">Save Attendance</h1>
        <Link
          href="/dashboard/admin/attendance/history"
          className="text-sm text-teal-600 hover:underline font-medium"
        >
          View History →
        </Link>
      </div>
      <div className="bg-white rounded-xl border border-gray-200 p-5 mb-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Batch *</label>
            <select value={selectedBatch} onChange={e => setSelectedBatch(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500">
              <option value="">Select batch</option>
              {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Date *</label>
            <input type="date" value={date} onChange={e => setDate(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Subject</label>
            <input value={subject} onChange={e => setSubject(e.target.value)} placeholder="e.g. Physics"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>
        </div>
      </div>

      {message && (
        <p className={`mb-4 text-sm px-4 py-2 rounded-lg ${message.includes('success') ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'}`}>
          {message}
        </p>
      )}

      {loadingStudents ? (
        <div className="space-y-2">{[...Array(5)].map((_, i) => <div key={i} className="h-12 bg-gray-100 rounded-lg animate-pulse" />)}</div>
      ) : students.length === 0 && selectedBatch ? (
        <p className="text-center text-gray-400 py-10">No active students in this batch.</p>
      ) : students.length > 0 ? (
        <>
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden mb-4">
            <div className="bg-gray-50 px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider flex justify-between">
              <span>Student</span>
              <span>Status</span>
            </div>
            <ul className="divide-y divide-gray-100">
              {students.map(s => (
                <li key={s.id} className="px-4 py-3 flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-800">{s.name ?? '—'}</span>
                  <div className="flex gap-2">
                    {(['PRESENT', 'ABSENT', 'LATE'] as AttendanceStatus[]).map(status => (
                      <button
                        key={status}
                        onClick={() => setStatus(s.id, status)}
                        className={`px-3 py-1 rounded-full text-xs font-medium border transition ${
                          attendance[s.id] === status
                            ? statusColors[status]
                            : 'bg-white text-gray-400 border-gray-200 hover:border-gray-400'
                        }`}
                      >
                        {status}
                      </button>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <button onClick={handleSave} disabled={saving}
            className="bg-teal-600 text-white px-6 py-2.5 rounded-lg font-medium hover:bg-teal-700 disabled:opacity-50 transition">
            {saving ? 'Saving...' : 'Save Attendance'}
          </button>
        </>
      ) : null}
    </div>
  )
}