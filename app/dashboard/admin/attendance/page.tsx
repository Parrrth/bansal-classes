// app/dashboard/admin/attendance/page.tsx
// Schema: public.attendance (student_id, batch_id, date, subject, status, lecture_slot)
// Students in batch: public.students (batch_id, name, id, is_active)

'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

// ISSUE-P4-ADM-001 FIX: do NOT call createClient() at module level.
// Moved inside component to avoid stale auth client.

type Batch = { id: string; name: string }
type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE'
type AttendanceRow = { studentId: string; name: string; status: AttendanceStatus }

export default function AttendancePage() {
  const supabase = createClient()  // inside component — fresh each mount

  const [batches, setBatches] = useState<Batch[]>([])
  const [selectedBatch, setSelectedBatch] = useState('')
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [subject, setSubject] = useState('')
  const [rows, setRows] = useState<AttendanceRow[]>([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [alreadySaved, setAlreadySaved] = useState(false)
  const [error, setError] = useState('')
  // FIX: hold tenant_id resolved once on mount from the admin's row
  const [tenantId, setTenantId] = useState<string | null>(null)

  // FIX: resolve tenant_id from the current admin's row on mount
  useEffect(() => {
    async function bootstrap() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const { data: adminRow } = await supabase
        .from('admins')
        .select('tenant_id')
        .eq('auth_user_id', user.id)
        .single()
      if (adminRow?.tenant_id) setTenantId(adminRow.tenant_id)
      // Load batches after we have the tenant
      const { data: batchData } = await supabase
        .from('batches')
        .select('id, name')
        .eq('is_active', true)
        .order('name')
      setBatches(batchData ?? [])
    }
    bootstrap()
  }, [])  // eslint-disable-line react-hooks/exhaustive-deps

  const loadStudents = useCallback(async () => {
    if (!selectedBatch || !date) return
    setLoading(true)
    setError('')
    setSaved(false)

    const { data: students, error: sErr } = await supabase
      .from('students')
      .select('id, name')
      .eq('batch_id', selectedBatch)
      .eq('is_active', true)
      .order('name')

    if (sErr) { setError(sErr.message); setLoading(false); return }

    const subjectKey = subject.trim() || 'General'
    const { data: existing } = await supabase
      .from('attendance')
      .select('student_id, status')
      .eq('batch_id', selectedBatch)
      .eq('date', date)
      .eq('subject', subjectKey)

    // Normalise existing statuses to uppercase for comparison
    const existingMap = new Map(
      (existing ?? []).map(r => [r.student_id, (r.status as string).toUpperCase() as AttendanceStatus])
    )
    setAlreadySaved((existing ?? []).length > 0)

    setRows(
      (students ?? []).map(s => ({
        studentId: s.id,
        name: s.name ?? '—',
        status: existingMap.get(s.id) ?? 'PRESENT',
      }))
    )
    setLoading(false)
  }, [selectedBatch, date, subject])  // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { loadStudents() }, [loadStudents])

  function setStatus(studentId: string, status: AttendanceStatus) {
    setRows(prev => prev.map(r => r.studentId === studentId ? { ...r, status } : r))
  }

  function markAll(status: AttendanceStatus) {
    setRows(prev => prev.map(r => ({ ...r, status })))
  }

  async function handleSave() {
    if (!selectedBatch || rows.length === 0) return
    // FIX: guard — tenant_id must be present before writing
    if (!tenantId) {
      setError('Session not ready — please refresh the page and try again.')
      return
    }
    setSaving(true)
    setError('')
    const subjectKey = subject.trim() || 'General'

    // FIX: include tenant_id in every record so the NOT NULL constraint is satisfied
    const records = rows.map(r => ({
      tenant_id:    tenantId,
      batch_id:     selectedBatch,
      student_id:   r.studentId,
      date,
      subject:      subjectKey,
      lecture_slot: 'default',
      status:       r.status,  // saves as UPPERCASE — normalised on student read
    }))

    const { error: upsertErr } = await supabase
      .from('attendance')
      .upsert(records, { onConflict: 'student_id,date,lecture_slot', ignoreDuplicates: false })

    if (upsertErr) setError(upsertErr.message)
    else { setSaved(true); setAlreadySaved(true) }
    setSaving(false)
  }

  const presentCount = rows.filter(r => r.status === 'PRESENT').length
  const absentCount = rows.filter(r => r.status === 'ABSENT').length
  const lateCount = rows.filter(r => r.status === 'LATE').length

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Attendance</h1>
          <p className="text-sm text-gray-500 mt-0.5">Mark daily batch attendance</p>
        </div>
        <Link href="/dashboard/admin/attendance/history" className="text-sm text-blue-600 hover:underline font-medium">
          View History →
        </Link>
      </div>

      {/* Filters */}
      <div className="bg-white border border-gray-200 rounded-xl px-6 py-5">
        <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4">Select Session</h2>
        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Batch *</label>
            <select value={selectedBatch} onChange={e => setSelectedBatch(e.target.value)} className={INPUT}>
              <option value="">Select batch…</option>
              {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Date *</label>
            <input type="date" value={date} max={new Date().toISOString().split('T')[0]}
              onChange={e => setDate(e.target.value)} className={INPUT} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Subject <span className="text-gray-400 font-normal">(optional)</span></label>
            <input type="text" value={subject} onChange={e => setSubject(e.target.value)}
              placeholder="e.g. Physics" className={INPUT} />
          </div>
        </div>
      </div>

      {error && <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">{error}</div>}
      {saved && <div className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-4 py-3">✅ Attendance saved.</div>}

      {selectedBatch ? (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          {/* Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-5 py-4 border-b border-gray-100 bg-gray-50">
            <div className="flex items-center gap-4 text-sm">
              {rows.length > 0 && (
                <>
                  <span className="text-green-700 font-semibold">✅ {presentCount}</span>
                  <span className="text-red-600 font-semibold">❌ {absentCount}</span>
                  <span className="text-amber-600 font-semibold">⏰ {lateCount}</span>
                  <span className="text-gray-400">/ {rows.length}</span>
                  {alreadySaved && !saved && (
                    <span className="text-xs text-amber-600 bg-amber-50 border border-amber-100 px-2 py-0.5 rounded-full">Already marked – editing</span>
                  )}
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500 mr-1">Mark all:</span>
              {(['PRESENT', 'ABSENT', 'LATE'] as AttendanceStatus[]).map(s => (
                <button key={s} onClick={() => markAll(s)}
                  className={`text-xs px-2.5 py-1 rounded-full font-medium border transition
                    ${s === 'PRESENT' ? 'bg-green-50 text-green-700 border-green-200 hover:bg-green-100'
                      : s === 'ABSENT' ? 'bg-red-50 text-red-600 border-red-200 hover:bg-red-100'
                      : 'bg-amber-50 text-amber-600 border-amber-200 hover:bg-amber-100'}`}>
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Rows */}
          {loading ? (
            <div className="divide-y">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="flex items-center gap-4 px-5 py-4 animate-pulse">
                  <div className="h-8 w-8 rounded-full bg-gray-200" />
                  <div className="h-4 bg-gray-200 rounded flex-1" />
                  <div className="flex gap-2">
                    {[...Array(3)].map((_, j) => <div key={j} className="h-8 w-20 bg-gray-100 rounded-full" />)}
                  </div>
                </div>
              ))}
            </div>
          ) : rows.length === 0 ? (
            <div className="text-center py-16">
              <p className="text-4xl mb-3">📋</p>
              <p className="text-sm text-gray-400 font-medium">No active students in this batch</p>
              <p className="text-xs text-gray-400 mt-1">Add students to this batch first</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {rows.map((r, i) => (
                <div key={r.studentId}
                  className={`flex items-center justify-between px-5 py-3.5 transition ${r.status === 'ABSENT' ? 'bg-red-50/40' : ''}`}>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-gray-400 w-5 tabular-nums">{i + 1}</span>
                    <div className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-semibold flex-shrink-0
                      ${r.status === 'PRESENT' ? 'bg-green-100 text-green-700'
                        : r.status === 'ABSENT' ? 'bg-red-100 text-red-600'
                        : 'bg-amber-100 text-amber-600'}`}>
                      {r.name.charAt(0).toUpperCase()}
                    </div>
                    <p className="text-sm font-medium text-gray-900">{r.name}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(['PRESENT', 'ABSENT', 'LATE'] as AttendanceStatus[]).map(s => (
                      <button key={s} onClick={() => setStatus(r.studentId, s)}
                        className={`text-xs px-3 py-1.5 rounded-full font-medium transition
                          ${r.status === s
                            ? s === 'PRESENT' ? 'bg-green-600 text-white'
                              : s === 'ABSENT' ? 'bg-red-500 text-white'
                              : 'bg-amber-500 text-white'
                            : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}>
                        {s === 'PRESENT' ? '✓ P' : s === 'ABSENT' ? '✗ A' : '⏰ L'}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {rows.length > 0 && (
            <div className="px-5 py-4 border-t border-gray-100 bg-gray-50 flex items-center justify-between">
              <p className="text-xs text-gray-500">{presentCount} present · {absentCount} absent · {lateCount} late</p>
              <button onClick={handleSave} 
                className="px-6 py-2.5 bg-blue-700 hover:bg-blue-800 text-white font-semibold text-sm rounded-lg transition disabled:opacity-60 disabled:cursor-not-allowed">
                {saving ? 'Saving…' : alreadySaved ? 'Update Attendance' : 'Save Attendance'}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="text-center py-16 bg-white rounded-xl border border-gray-200">
          <p className="text-4xl mb-3">✅</p>
          <p className="text-gray-500 text-sm font-medium">Select a batch to begin</p>
          <p className="text-gray-400 text-xs mt-1">Choose batch, date and subject above</p>
        </div>
      )}
    </div>
  )
}

const INPUT = `w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
  focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white transition`
