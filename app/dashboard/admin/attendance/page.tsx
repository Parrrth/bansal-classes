// app/dashboard/admin/attendance/page.tsx
'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type Batch = { id: string; name: string }
type Student = { id: string; name: string; login_id: string | null }
type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE'

type AttendanceRecord = {
  student_id: string
  status: AttendanceStatus
}

export default function AttendancePage() {
  const [batches, setBatches] = useState<Batch[]>([])
  const [selectedBatch, setSelectedBatch] = useState('')
  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().split('T')[0]
  )
  const [students, setStudents] = useState<Student[]>([])
  const [attendance, setAttendance] = useState<Record<string, AttendanceStatus>>({})
  const [existingRecords, setExistingRecords] = useState<Record<string, AttendanceStatus>>({})
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [subject, setSubject] = useState('')

  useEffect(() => {
    supabase.from('batches').select('id, name').order('name')
      .then(({ data }) => setBatches(data ?? []))
  }, [])

  const loadStudentsAndAttendance = useCallback(async () => {
    if (!selectedBatch) return
    setLoading(true)
    setSaved(false)

    // Load students in batch
    const { data: enrollments } = await supabase
      .from('batch_enrollments')
      .select('users(id, name, login_id)')
      .eq('batch_id', selectedBatch)

    const studs: Student[] = (enrollments ?? [])
      .map((e: any) => e.users)
      .filter(Boolean)
      .sort((a: Student, b: Student) => a.name.localeCompare(b.name))

    // Load existing attendance for this batch+date
    const { data: existing } = await supabase
      .from('attendance')
      .select('student_id, status')
      .eq('batch_id', selectedBatch)
      .eq('date', selectedDate)

    const existingMap: Record<string, AttendanceStatus> = {}
    ;(existing ?? []).forEach((r: AttendanceRecord) => {
      existingMap[r.student_id] = r.status
    })

    // Pre-fill attendance — existing first, else default PRESENT
    const attMap: Record<string, AttendanceStatus> = {}
    studs.forEach(s => {
      attMap[s.id] = existingMap[s.id] ?? 'PRESENT'
    })

    setStudents(studs)
    setAttendance(attMap)
    setExistingRecords(existingMap)
    setLoading(false)
  }, [selectedBatch, selectedDate])

  useEffect(() => {
    loadStudentsAndAttendance()
  }, [loadStudentsAndAttendance])

  function setAll(status: AttendanceStatus) {
    const updated: Record<string, AttendanceStatus> = {}
    students.forEach(s => { updated[s.id] = status })
    setAttendance(updated)
  }

  function toggle(studentId: string, status: AttendanceStatus) {
    setAttendance(prev => ({ ...prev, [studentId]: status }))
  }

  async function handleSave() {
    if (!selectedBatch || students.length === 0) return
    setSaving(true)
    setSaved(false)

    const res = await fetch('/api/admin/save-attendance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        batchId: selectedBatch,
        date: selectedDate,
        subject: subject.trim() || null,
        records: students.map(s => ({
          student_id: s.id,
          status: attendance[s.id] ?? 'PRESENT',
        })),
      }),
    })

    setSaving(false)
    if (res.ok) {
      setSaved(true)
      loadStudentsAndAttendance()
    }
  }

  const presentCount = Object.values(attendance).filter(v => v === 'PRESENT').length
  const absentCount = Object.values(attendance).filter(v => v === 'ABSENT').length
  const lateCount = Object.values(attendance).filter(v => v === 'LATE').length
  const isAlreadySaved = Object.keys(existingRecords).length > 0

  return (
    <div className="space-y-5 max-w-4xl mx-auto">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Attendance</h1>
          <p className="text-sm text-gray-500 mt-0.5">Mark or edit attendance by batch and date</p>
        </div>
        <Link href="/dashboard/admin/attendance/history"
              className="text-sm text-blue-600 hover:underline">
          View History →
        </Link>
      </div>

      {/* Controls */}
      <div className="bg-white border border-gray-200 rounded-xl p-5">
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-gray-700">Batch *</label>
            <select
              value={selectedBatch}
              onChange={e => setSelectedBatch(e.target.value)}
              className={inputCls}
            >
              <option value="">— Select batch —</option>
              {batches.map(b => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-gray-700">Date *</label>
            <input
              type="date"
              value={selectedDate}
              onChange={e => setSelectedDate(e.target.value)}
              className={inputCls}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-gray-700">Subject (optional)</label>
            <input
              type="text"
              value={subject}
              onChange={e => setSubject(e.target.value)}
              placeholder="e.g. Physics, Maths"
              className={inputCls}
            />
          </div>
        </div>
      </div>

      {/* Student list */}
      {selectedBatch && !loading && students.length > 0 && (
        <>
          {/* Summary + bulk actions */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3 text-sm">
              <span className="px-2.5 py-1 bg-green-50 text-green-700 rounded-full font-medium">
                ✓ {presentCount} Present
              </span>
              <span className="px-2.5 py-1 bg-red-50 text-red-700 rounded-full font-medium">
                ✗ {absentCount} Absent
              </span>
              {lateCount > 0 && (
                <span className="px-2.5 py-1 bg-amber-50 text-amber-700 rounded-full font-medium">
                  ⏱ {lateCount} Late
                </span>
              )}
              {isAlreadySaved && (
                <span className="px-2.5 py-1 bg-blue-50 text-blue-700 rounded-full text-xs">
                  Previously saved
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-400">Mark all:</span>
              {(['PRESENT', 'ABSENT', 'LATE'] as AttendanceStatus[]).map(s => (
                <button
                  key={s}
                  onClick={() => setAll(s)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition
                    ${s === 'PRESENT' ? 'border-green-200 text-green-700 hover:bg-green-50' :
                      s === 'ABSENT' ? 'border-red-200 text-red-700 hover:bg-red-50' :
                      'border-amber-200 text-amber-700 hover:bg-amber-50'}`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Student rows */}
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            <div className="divide-y divide-gray-50">
              {students.map((s, i) => (
                <div key={s.id}
                     className="flex items-center justify-between px-5 py-3 hover:bg-gray-50">
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-gray-400 w-6 text-right">{i + 1}</span>
                    <div className="h-8 w-8 rounded-full bg-blue-100 flex items-center
                                    justify-center text-blue-700 text-xs font-semibold">
                      {s.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">{s.name}</p>
                      {s.login_id && (
                        <p className="text-xs text-gray-400 font-mono">{s.login_id}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {(['PRESENT', 'ABSENT', 'LATE'] as AttendanceStatus[]).map(status => (
                      <button
                        key={status}
                        onClick={() => toggle(s.id, status)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition
                          ${attendance[s.id] === status
                            ? status === 'PRESENT'
                              ? 'bg-green-600 text-white border-green-600'
                              : status === 'ABSENT'
                              ? 'bg-red-600 text-white border-red-600'
                              : 'bg-amber-500 text-white border-amber-500'
                            : 'bg-white text-gray-500 border-gray-200 hover:border-gray-300'
                          }`}
                      >
                        {status === 'PRESENT' ? 'P' : status === 'ABSENT' ? 'A' : 'L'}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Save bar */}
          <div className="flex items-center justify-between bg-white border border-gray-200
                          rounded-xl px-5 py-4">
            {saved ? (
              <span className="text-sm text-green-700 font-medium">✓ Attendance saved successfully</span>
            ) : (
              <span className="text-sm text-gray-500">
                {isAlreadySaved ? 'This will overwrite existing records for this date.' : 'Ready to save.'}
              </span>
            )}
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-6 py-2 bg-blue-700 hover:bg-blue-800 text-white
                         text-sm font-semibold rounded-lg transition disabled:opacity-60"
            >
              {saving ? 'Saving…' : isAlreadySaved ? 'Update Attendance' : 'Save Attendance'}
            </button>
          </div>
        </>
      )}

      {selectedBatch && !loading && students.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 text-center bg-white
                        border border-gray-200 rounded-xl">
          <span className="text-3xl mb-3">👥</span>
          <p className="text-gray-500">No students enrolled in this batch yet.</p>
          <Link href="/dashboard/admin/students/create"
                className="mt-3 text-sm text-blue-600 hover:underline">
            Add students →
          </Link>
        </div>
      )}

      {loading && (
        <div className="bg-white border border-gray-200 rounded-xl p-8 text-center">
          <div className="animate-spin h-6 w-6 border-2 border-blue-600 border-t-transparent
                          rounded-full mx-auto" />
          <p className="text-sm text-gray-400 mt-3">Loading students…</p>
        </div>
      )}
    </div>
  )
}

const inputCls = `w-full px-3 py-2 border border-gray-200 rounded-lg text-sm
  focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white transition`