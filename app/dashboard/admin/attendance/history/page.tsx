'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'

// ISSUE-P4-ADM-001 FIX: createClient() must NOT be at module level (stale auth).
// Moved inside component.

type Record_ = {
  id: string
  student_id: string
  student_name: string
  date: string
  status: string
  subject: string | null
  batch_name: string
}

export default function AttendanceHistoryPage() {
  const supabase = createClient()  // inside component — fresh each mount

  const [records, setRecords] = useState<Record_[]>([])
  const [batches, setBatches] = useState<{ id: string; name: string }[]>([])
  const [students, setStudents] = useState<{ id: string; name: string }[]>([])
  const [loading, setLoading] = useState(false)
  const [hitLimit, setHitLimit] = useState(false)
  const [filterBatch, setFilterBatch] = useState('')
  const [filterStudent, setFilterStudent] = useState('')
  const [filterFrom, setFilterFrom] = useState('')
  const [filterTo, setFilterTo] = useState('')

  useEffect(() => {
    Promise.all([
      supabase.from('batches').select('id, name').eq('is_active', true).order('name'),
      supabase.from('students').select('id, name').eq('is_active', true).order('name'),
    ]).then(([b, s]) => { setBatches(b.data ?? []); setStudents(s.data ?? []) })
  }, [])  // eslint-disable-line react-hooks/exhaustive-deps

  const fetchRecords = useCallback(async () => {
    setLoading(true)
    let query = supabase
      .from('attendance')
      .select('id, date, status, subject, batch_id, student_id, students(name), batches(name)')
      .order('date', { ascending: false })
      .limit(200)

    if (filterBatch) query = query.eq('batch_id', filterBatch)
    if (filterStudent) query = query.eq('student_id', filterStudent)
    if (filterFrom) query = query.gte('date', filterFrom)
    if (filterTo) query = query.lte('date', filterTo)

    const { data } = await query
    const mapped = (data ?? []).map((r: any) => ({
      id: r.id,
      student_id: r.student_id,
      student_name: Array.isArray(r.students) ? r.students[0]?.name : r.students?.name ?? '—',
      date: r.date,
      // ISSUE-P4-ADM-002 FIX: normalise to uppercase so statusBadge always matches
      status: (r.status as string).toUpperCase(),
      subject: r.subject,
      batch_name: Array.isArray(r.batches) ? r.batches[0]?.name : r.batches?.name ?? '—',
    }))
    setRecords(mapped)
    setHitLimit((data ?? []).length === 200)
    setLoading(false)
  }, [filterBatch, filterStudent, filterFrom, filterTo])  // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { fetchRecords() }, [fetchRecords])

  // ISSUE-P4-ADM-003 FIX: status is now always uppercase after mapping above
  const summary: Record<string, { name: string; present: number; absent: number; late: number }> = {}
  records.forEach(r => {
    if (!summary[r.student_id]) summary[r.student_id] = { name: r.student_name, present: 0, absent: 0, late: 0 }
    if (r.status === 'PRESENT') summary[r.student_id].present++
    else if (r.status === 'ABSENT') summary[r.student_id].absent++
    else if (r.status === 'LATE') summary[r.student_id].late++
  })

  const statusBadge = (status: string) => {
    if (status === 'PRESENT') return 'bg-green-50 text-green-700'
    if (status === 'ABSENT') return 'bg-red-50 text-red-600'
    if (status === 'LATE') return 'bg-amber-50 text-amber-700'
    return 'bg-gray-100 text-gray-500'
  }

  return (
    <div className="space-y-5 max-w-6xl mx-auto">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Attendance History</h1>
        <p className="text-sm text-gray-500 mt-0.5">Filter and review past attendance records</p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Batch</label>
            <select value={filterBatch} onChange={e => setFilterBatch(e.target.value)}
                    className={inputCls}>
              <option value="">All</option>
              {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Student</label>
            <select value={filterStudent} onChange={e => setFilterStudent(e.target.value)}
                    className={inputCls}>
              <option value="">All</option>
              {students.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">From</label>
            <input type="date" value={filterFrom}
                   onChange={e => setFilterFrom(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">To</label>
            <input type="date" value={filterTo}
                   onChange={e => setFilterTo(e.target.value)} className={inputCls} />
          </div>
        </div>
      </div>

      {/* Summary cards — only show when filtering by a specific student */}
      {filterStudent && summary[filterStudent] && (() => {
        const s = summary[filterStudent]
        const total = s.present + s.absent + s.late
        const pct = total ? ((s.present + s.late) / total * 100).toFixed(1) : '0'
        return (
          <div className="grid grid-cols-4 gap-3">
            {[
              { label: 'Total Classes', value: total, color: 'text-gray-900' },
              { label: 'Present', value: s.present, color: 'text-green-700' },
              { label: 'Absent', value: s.absent, color: 'text-red-600' },
              { label: 'Attendance %', value: `${pct}%`, color: parseFloat(pct) >= 75 ? 'text-green-700' : 'text-red-600' },
            ].map(item => (
              <div key={item.label}
                   className="bg-white rounded-xl border border-gray-200 px-4 py-3 text-center">
                <p className={`text-xl font-bold tabular-nums ${item.color}`}>{item.value}</p>
                <p className="text-xs text-gray-400 mt-0.5">{item.label}</p>
              </div>
            ))}
          </div>
        )
      })()}

      {/* Records table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3 animate-pulse">
            {[...Array(6)].map((_, i) => <div key={i} className="h-10 bg-gray-100 rounded" />)}
          </div>
        ) : records.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-3xl mb-3">📋</p>
            <p className="text-sm text-gray-400 font-medium">No records found</p>
            <p className="text-xs text-gray-400 mt-1">Try adjusting your filters</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Student</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Batch</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Date</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Subject</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {records.map(r => (
                  <tr key={r.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-2.5 font-medium text-gray-900">{r.student_name}</td>
                    <td className="px-4 py-2.5 text-gray-500">{r.batch_name}</td>
                    <td className="px-4 py-2.5 text-gray-500 tabular-nums">
                      {new Date(r.date).toLocaleDateString('en-IN')}
                    </td>
                    <td className="px-4 py-2.5 text-gray-500">{r.subject ?? '—'}</td>
                    <td className="px-4 py-2.5">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium
                        ${statusBadge(r.status)}`}>
                        {r.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {hitLimit && (
              <p className="px-4 py-2 text-xs text-amber-600 border-t border-gray-100">
                ⚠ Showing latest 200 records — use date filters to narrow down.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

const inputCls = `w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
  focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white transition`
