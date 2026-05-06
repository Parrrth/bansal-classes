// app/dashboard/student/attendance/page.tsx
'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type AttendanceRow = {
  id: string
  date: string
  status: string
  lecture_slot: string | null
  subject: string | null
  batch_id: string | null
  batch_name?: string | null
}

type Stats = {
  total: number
  present: number
  absent: number
  late: number
  percentage: number
}

export default function StudentAttendancePage() {
  const [records, setRecords] = useState<AttendanceRow[]>([])
  const [stats, setStats] = useState<Stats>({ total: 0, present: 0, absent: 0, late: 0, percentage: 0 })
  const [loading, setLoading] = useState(true)
  const [filterMonth, setFilterMonth] = useState('')

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { setLoading(false); return }

      const { data: studentData } = await supabase
        .from('students')
        .select('id')
        .eq('auth_user_id', user.id)
        .single()

      if (!studentData) { setLoading(false); return }

      const { data: attData } = await supabase
        .from('attendance')
        .select('id, date, status, lecture_slot, subject, batch_id, batches(name)')
        .eq('student_id', studentData.id)
        .order('date', { ascending: false })

      // Normalize status to lowercase so all comparisons are consistent
      const rows: AttendanceRow[] = (attData ?? []).map((a: any) => ({
        ...a,
        status: (a.status as string).toLowerCase(),
        batch_name: a.batches?.name ?? null,
      }))

      setRecords(rows)
      computeStats(rows)
      setLoading(false)
    }
    load()
  }, [])

  function computeStats(rows: AttendanceRow[]) {
    const total = rows.length
    const present = rows.filter(r => r.status === 'present').length
    const absent = rows.filter(r => r.status === 'absent').length
    const late = rows.filter(r => r.status === 'late').length
    const percentage = total > 0 ? Math.round((present / total) * 100) : 0
    setStats({ total, present, absent, late, percentage })
  }

  // Filtered records
  const displayed = filterMonth
    ? records.filter(r => r.date.startsWith(filterMonth))
    : records

  // Unique months for filter
  const months = Array.from(new Set(records.map(r => r.date.substring(0, 7)))).sort().reverse()

  const statusConfig: Record<string, { label: string; cls: string }> = {
    present: { label: 'Present', cls: 'bg-green-50 text-green-700 border-green-100' },
    absent:  { label: 'Absent',  cls: 'bg-red-50 text-red-600 border-red-100' },
    late:    { label: 'Late',    cls: 'bg-amber-50 text-amber-700 border-amber-100' },
    leave:   { label: 'Leave',   cls: 'bg-blue-50 text-blue-600 border-blue-100' },
  }

  return (
    <div className="max-w-4xl mx-auto space-y-5">

      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-gray-900">My Attendance</h1>
        <p className="text-sm text-gray-500 mt-0.5">Your full attendance record</p>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-24 bg-white border border-gray-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          {/* ── Stats ── */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <StatCard label="Total Classes" value={stats.total} color="text-gray-800" />
            <StatCard label="Present" value={stats.present} color="text-green-600" />
            <StatCard label="Absent" value={stats.absent} color="text-red-600" />
            <StatCard
              label="Attendance"
              value={`${stats.percentage}%`}
              color={stats.percentage >= 75 ? 'text-green-600' : 'text-red-600'}
              sub={stats.percentage < 75 ? 'Below 75%' : 'Good standing'}
            />
          </div>

          {/* Attendance bar */}
          {stats.total > 0 && (
            <div className="bg-white border border-gray-200 rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-gray-600">Attendance Rate</span>
                <span className={`text-xs font-bold ${
                  stats.percentage >= 75 ? 'text-green-600' : 'text-red-600'
                }`}>{stats.percentage}%</span>
              </div>
              <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    stats.percentage >= 75 ? 'bg-green-500' : 'bg-red-500'
                  }`}
                  style={{ width: `${stats.percentage}%` }}
                />
              </div>
              {stats.percentage < 75 && (
                <p className="text-xs text-red-600 mt-2">
                  ⚠ You need {75 - stats.percentage}% more to reach the required 75% threshold.
                </p>
              )}
            </div>
          )}

          {/* Filter */}
          <div className="flex items-center gap-3 flex-wrap">
            <select
              value={filterMonth}
              onChange={e => setFilterMonth(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm
                         focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            >
              <option value="">All months</option>
              {months.map(m => (
                <option key={m} value={m}>
                  {new Date(m + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
                </option>
              ))}
            </select>
            {filterMonth && (
              <button onClick={() => setFilterMonth('')}
                      className="text-xs text-blue-600 hover:underline">
                Clear filter
              </button>
            )}
            <span className="text-xs text-gray-400 ml-auto">
              {displayed.length} record{displayed.length !== 1 ? 's' : ''}
            </span>
          </div>

          {/* ── Table ── */}
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            {displayed.length === 0 ? (
              <div className="flex flex-col items-center py-14 text-gray-400">
                <span className="text-3xl mb-3">📅</span>
                <p className="text-sm text-gray-500">No records found</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 bg-gray-50">
                      <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Date</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide hidden sm:table-cell">Subject</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide hidden md:table-cell">Batch</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide hidden md:table-cell">Slot</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {displayed.map(r => {
                      const sc = statusConfig[r.status] ?? { label: r.status, cls: 'bg-gray-100 text-gray-600 border-gray-200' }
                      return (
                        <tr key={r.id} className="hover:bg-gray-50 transition">
                          <td className="px-4 py-3 font-medium text-gray-800">
                            {new Date(r.date).toLocaleDateString('en-IN', {
                              day: 'numeric', month: 'short', year: 'numeric',
                            })}
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full
                                             text-xs font-medium border ${sc.cls}`}>
                              {sc.label}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-gray-600 hidden sm:table-cell">
                            {r.subject ?? <span className="text-gray-300">—</span>}
                          </td>
                          <td className="px-4 py-3 text-gray-500 text-xs hidden md:table-cell">
                            {r.batch_name ?? <span className="text-gray-300">—</span>}
                          </td>
                          <td className="px-4 py-3 text-gray-500 text-xs hidden md:table-cell">
                            {r.lecture_slot ?? <span className="text-gray-300">—</span>}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}

function StatCard({
  label, value, color, sub,
}: { label: string; value: string | number; color: string; sub?: string }) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl px-4 py-4">
      <p className="text-xs text-gray-500 font-medium">{label}</p>
      <p className={`text-2xl font-bold mt-1 tabular-nums ${color}`}>{value}</p>
      {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
    </div>
  )
}
