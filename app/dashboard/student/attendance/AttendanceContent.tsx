// app/dashboard/student/attendance/AttendanceContent.tsx
'use client'

import { useEffect, useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useStudentContext } from '@/context/StudentContext'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

// ISSUE-P4-001 FIX: status values in DB are mixed-case (PRESENT / present).
// Normalise to lowercase on fetch so STATUS_COLORS map always matches.

type AttRow = {
  id: string
  date: string
  status: string           // always lowercase after normalisation
  lecture_slot: string     // NOT NULL in DB
  subject: string | null
}

const STATUS_COLORS: Record<string, { bg: string; border: string; dot: string; label: string }> = {
  present: { bg: 'bg-green-50',  border: 'border-green-300', dot: 'bg-green-500',  label: 'Present' },
  absent:  { bg: 'bg-red-50',   border: 'border-red-300',   dot: 'bg-red-500',    label: 'Absent'  },
  late:    { bg: 'bg-amber-50', border: 'border-amber-300', dot: 'bg-amber-500',  label: 'Late'    },
  leave:   { bg: 'bg-blue-50',  border: 'border-blue-300',  dot: 'bg-blue-500',   label: 'Leave'   },
}

function daysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate()
}
function firstDayOfMonth(year: number, month: number) {
  const d = new Date(year, month, 1).getDay()
  return d === 0 ? 6 : d - 1
}

export default function AttendanceContent() {
  const { student, loaded } = useStudentContext()
  const { config } = useGlobalConfig()
  const accent = config?.secondary_color ?? '#059669'  // R06

  const [rows, setRows]       = useState<AttRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState<string | null>(null)
  const [view, setView]       = useState<'calendar' | 'list'>('calendar')
  const [popover, setPopover] = useState<AttRow[] | null>(null)
  const [popDate, setPopDate] = useState<string>('')

  const now = new Date()
  const [calYear, setCalYear]   = useState(now.getFullYear())
  const [calMonth, setCalMonth] = useState(now.getMonth())
  const [monthFilter, setMonthFilter]     = useState<string>('all')
  const [subjectFilter, setSubjectFilter] = useState<string>('all')

  // R08: depend on student?.id not full student object
  useEffect(() => {
    if (!loaded) return
    if (!student) { setLoading(false); return }
    // createClient() inside effect — not at module level
    const supabase = createClient()
    supabase
      .from('attendance')
      .select('id, date, status, lecture_slot, subject')
      .eq('student_id', student.id)
      .order('date', { ascending: false })
      .then(({ data, error: e }) => {
        if (e) { setError('Could not load attendance. Please try again.'); setLoading(false); return }
        // ISSUE-P4-001 FIX: normalise status to lowercase
        setRows((data ?? []).map(r => ({ ...r, status: (r.status as string).toLowerCase() })))
        setLoading(false)
      })
  }, [loaded, student?.id])  // R08

  // ISSUE-P4-005 FIX: stats now work because status is always lowercase
  const stats = useMemo(() => {
    const total   = rows.length
    const present = rows.filter(r => r.status === 'present' || r.status === 'late').length
    const absent  = rows.filter(r => r.status === 'absent').length
    const pct     = total > 0 ? Math.round((present / total) * 100) : 0
    return { total, present, absent, pct }
  }, [rows])

  const byDate = useMemo(() => {
    const m: Record<string, AttRow[]> = {}
    rows.forEach(r => {
      if (!m[r.date]) m[r.date] = []
      m[r.date].push(r)
    })
    return m
  }, [rows])

  const subjects = useMemo(() => {
    const s = new Set(rows.map(r => r.subject).filter(Boolean))
    return Array.from(s) as string[]
  }, [rows])

  const months = useMemo(() => {
    const s = new Set(rows.map(r => r.date.slice(0, 7)))
    return Array.from(s).sort().reverse()
  }, [rows])

  const filteredRows = useMemo(() => {
    return rows.filter(r => {
      const monthOk   = monthFilter === 'all' || r.date.startsWith(monthFilter)
      const subjectOk = subjectFilter === 'all' || r.subject === subjectFilter
      return monthOk && subjectOk
    })
  }, [rows, monthFilter, subjectFilter])

  const totalDays   = daysInMonth(calYear, calMonth)
  const startOffset = firstDayOfMonth(calYear, calMonth)
  const todayStr    = now.toISOString().split('T')[0]

  function prevMonth() {
    if (calMonth === 0) { setCalMonth(11); setCalYear(y => y - 1) }
    else setCalMonth(m => m - 1)
  }
  function nextMonth() {
    if (calMonth === 11) { setCalMonth(0); setCalYear(y => y + 1) }
    else setCalMonth(m => m + 1)
  }

  // Status is already lowercase after normalisation
  function getCellStatus(dateStr: string): string | null {
    const recs = byDate[dateStr]
    if (!recs || recs.length === 0) return null
    if (recs.some(r => r.status === 'absent'))  return 'absent'
    if (recs.some(r => r.status === 'late'))    return 'late'
    if (recs.some(r => r.status === 'leave'))   return 'leave'
    if (recs.some(r => r.status === 'present')) return 'present'
    return null
  }

  // R03 — three required render states
  if (!loaded) {
    return (
      <div className="space-y-4 max-w-3xl mx-auto">
        {[...Array(3)].map((_, i) => <div key={i} className="h-24 bg-gray-200 rounded-xl animate-pulse" />)}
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

  if (loading) return (
    <div className="space-y-4 max-w-3xl mx-auto">
      {[...Array(3)].map((_, i) => <div key={i} className="h-24 bg-gray-200 rounded-xl animate-pulse" />)}
    </div>
  )

  return (
    <div className="max-w-3xl mx-auto space-y-5" onClick={() => setPopover(null)}>
      <div>
        <h1 className="text-xl font-bold text-gray-900">Attendance</h1>
        <p className="text-sm text-gray-500 mt-0.5">Your class attendance record</p>
      </div>

      {error && <div className="bg-red-50 border border-red-200 rounded-xl px-5 py-4 text-sm text-red-700">⚠️ {error}</div>}

      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total Classes', value: stats.total,   color: 'text-gray-900' },
          { label: 'Present',       value: stats.present, color: 'text-green-600' },
          { label: 'Absent',        value: stats.absent,  color: 'text-red-600' },
          { label: 'Attendance %',  value: `${stats.pct}%`, color: stats.pct >= 75 ? 'text-green-600' : 'text-red-600' },
        ].map(s => (
          <div key={s.label} className="bg-white border border-gray-200 rounded-xl px-4 py-4">
            <p className="text-xs text-gray-500 font-medium">{s.label}</p>
            <p className={`text-2xl font-bold tabular-nums mt-1 ${s.color}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Progress bar */}
      {stats.total > 0 && (
        <div className="bg-white border border-gray-200 rounded-xl px-5 py-3">
          <div className="flex justify-between text-xs text-gray-500 mb-1.5">
            <span>Attendance</span>
            <span className={stats.pct < 75 ? 'text-red-500 font-semibold' : 'text-green-600 font-semibold'}>
              {stats.pct}% {stats.pct < 75 ? '⚠️ Below 75%' : '✓ Good standing'}
            </span>
          </div>
          <div className="h-2 bg-gray-100 rounded-full overflow-hidden relative">
            <div className="h-full rounded-full transition-all" style={{ width: `${stats.pct}%`, backgroundColor: accent }} />
            <div className="absolute top-0 bottom-0 w-px bg-gray-400" style={{ left: '75%' }} />
          </div>
          <p className="text-xs text-gray-400 mt-1">75% threshold marker shown</p>
        </div>
      )}

      {rows.length === 0 ? (
        <div className="flex flex-col items-center py-16 text-center">
          <span className="text-5xl mb-4">📅</span>
          <h3 className="text-base font-semibold text-gray-800">No attendance records</h3>
          <p className="text-sm text-gray-500 mt-1 max-w-xs">Your attendance will appear here once classes begin</p>
        </div>
      ) : (
        <>
          {/* View toggle */}
          <div className="flex gap-2">
            {(['calendar','list'] as const).map(v => (
              <button key={v} onClick={() => setView(v)}
                className={`text-sm px-4 py-1.5 rounded-full font-medium border transition ${
                  view === v ? 'text-white border-transparent' : 'bg-white text-gray-600 border-gray-200'
                }`}
                style={view === v ? { backgroundColor: accent } : {}}>
                {v === 'calendar' ? '🗓️ Calendar' : '📋 List'}
              </button>
            ))}
          </div>

          {/* Calendar view */}
          {view === 'calendar' && (
            <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
                <button onClick={prevMonth} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 transition">←</button>
                <p className="text-sm font-semibold text-gray-900">
                  {new Date(calYear, calMonth).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
                </p>
                <button onClick={nextMonth} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 transition">→</button>
              </div>
              <div className="grid grid-cols-7 border-b border-gray-100">
                {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d => (
                  <div key={d} className="text-center py-2 text-xs font-semibold text-gray-400">{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7">
                {Array.from({ length: startOffset }).map((_, i) => <div key={`e${i}`} />)}
                {Array.from({ length: totalDays }).map((_, i) => {
                  const day = i + 1
                  const dateStr = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
                  const cellStatus = getCellStatus(dateStr)
                  const sc = cellStatus ? STATUS_COLORS[cellStatus] : null
                  const isToday = dateStr === todayStr
                  const records = byDate[dateStr] ?? []
                  return (
                    <div
                      key={day}
                      className={`relative aspect-square flex items-center justify-center text-xs border-[0.5px] border-gray-100 cursor-pointer transition hover:opacity-80 ${
                        sc ? `${sc.bg} ${sc.border} border` : 'hover:bg-gray-50'
                      } ${isToday ? 'ring-2 ring-offset-1 ring-blue-400' : ''}`}
                      onClick={e => { e.stopPropagation(); if (records.length) { setPopover(records); setPopDate(dateStr) } }}
                    >
                      <span className={`font-medium ${sc ? '' : 'text-gray-500'}`}>{day}</span>
                      {cellStatus && <span className={`absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full ${sc?.dot}`} />}
                    </div>
                  )
                })}
              </div>
              <div className="flex flex-wrap gap-3 px-5 py-3 border-t border-gray-100">
                {Object.entries(STATUS_COLORS).map(([k, v]) => (
                  <div key={k} className="flex items-center gap-1.5">
                    <span className={`w-3 h-3 rounded-sm ${v.bg} border ${v.border}`} />
                    <span className="text-xs text-gray-500">{v.label}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Popover */}
          {popover && (
            <div className="fixed inset-0 z-40 flex items-center justify-center p-4" onClick={() => setPopover(null)}>
              <div className="bg-white rounded-2xl shadow-xl border border-gray-200 p-4 w-64 space-y-2" onClick={e => e.stopPropagation()}>
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-gray-900">
                    {new Date(popDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </p>
                  <button onClick={() => setPopover(null)} className="text-gray-400 text-lg leading-none">×</button>
                </div>
                {popover.map(r => {
                  const sc = STATUS_COLORS[r.status] ?? STATUS_COLORS.present
                  return (
                    <div key={r.id} className={`rounded-lg px-3 py-2 ${sc.bg}`}>
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${sc.dot}`} />
                        <span className="text-xs font-semibold text-gray-800">{sc.label}</span>
                      </div>
                      {r.subject && <p className="text-xs text-gray-600 mt-0.5">{r.subject}</p>}
                      {r.lecture_slot && r.lecture_slot !== 'default' && (
                        <p className="text-xs text-gray-400">{r.lecture_slot}</p>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* List view */}
          {view === 'list' && (
            <div className="space-y-3">
              <div className="flex gap-2 flex-wrap">
                <select value={monthFilter} onChange={e => setMonthFilter(e.target.value)}
                  className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs text-gray-700 bg-white focus:outline-none">
                  <option value="all">All Months</option>
                  {months.map(m => (
                    <option key={m} value={m}>
                      {new Date(m + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
                    </option>
                  ))}
                </select>
                {subjects.length > 0 && (
                  <select value={subjectFilter} onChange={e => setSubjectFilter(e.target.value)}
                    className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs text-gray-700 bg-white focus:outline-none">
                    <option value="all">All Subjects</option>
                    {subjects.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                )}
              </div>
              <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                {filteredRows.length === 0 ? (
                  <p className="text-sm text-gray-400 text-center py-10">No records match the filter</p>
                ) : (
                  <div className="divide-y divide-gray-50">
                    {filteredRows.map(r => {
                      const sc = STATUS_COLORS[r.status] ?? STATUS_COLORS.present
                      return (
                        <div key={r.id} className="flex items-center gap-3 px-5 py-3">
                          <span className={`w-2 h-2 rounded-full flex-shrink-0 ${sc.dot}`} />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-gray-800">
                              {new Date(r.date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
                            </p>
                            {(r.subject || (r.lecture_slot && r.lecture_slot !== 'default')) && (
                              <p className="text-xs text-gray-400">
                                {r.subject ?? ''}{r.subject && r.lecture_slot && r.lecture_slot !== 'default' ? ' · ' : ''}{r.lecture_slot !== 'default' ? r.lecture_slot : ''}
                              </p>
                            )}
                          </div>
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${sc.bg} border ${sc.border}`}>{sc.label}</span>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
