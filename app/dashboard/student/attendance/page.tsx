'use client'

import { useEffect, useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useStudent } from '@/context/StudentContext'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

const supabase = createClient()

type AttRecord = {
  id: string; date: string; status: string
  lecture_slot: string | null; subject: string | null
}

type ViewMode = 'calendar' | 'list'

const DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December']

function statusStyle(status: string) {
  if (status === 'present') return 'bg-emerald-50 border-emerald-300 text-emerald-800'
  if (status === 'absent')  return 'bg-red-50 border-red-300 text-red-800'
  if (status === 'late')    return 'bg-amber-50 border-amber-300 text-amber-800'
  if (status === 'leave')   return 'bg-blue-50 border-blue-300 text-blue-800'
  return 'bg-gray-50 border-gray-200 text-gray-400'
}

export default function AttendancePage() {
  const student = useStudent()
  const { config } = useGlobalConfig()
  const secondaryColor = config?.secondary_color ?? '#059669'

  const [records,  setRecords]  = useState<AttRecord[]>([])
  const [loading,  setLoading]  = useState(true)
  const [error,    setError]    = useState<string | null>(null)
  const [view,     setView]     = useState<ViewMode>('calendar')
  const [calYear,  setCalYear]  = useState(new Date().getFullYear())
  const [calMonth, setCalMonth] = useState(new Date().getMonth())
  const [tooltip,  setTooltip]  = useState<AttRecord | null>(null)

  // List filters
  const [monthFilter,   setMonthFilter]   = useState<string>('all')
  const [subjectFilter, setSubjectFilter] = useState<string>('all')

  useEffect(() => {
    if (!student) return
    setLoading(true)
    supabase
      .from('attendance')
      .select('id, date, status, lecture_slot, subject')
      .eq('student_id', student.id)
      .order('date', { ascending: false })
      .then(({ data, error: e }) => {
        if (e) { setError('Could not load attendance. Please refresh.'); setLoading(false); return }
        setRecords((data ?? []) as AttRecord[])
        setLoading(false)
      })
  }, [student])

  const total   = records.length
  const present = records.filter(r => r.status === 'present').length
  const absent  = records.filter(r => r.status === 'absent').length
  const late    = records.filter(r => r.status === 'late').length
  const attPct  = total > 0 ? Math.round((present / total) * 100) : null

  // Calendar grid for current month
  const calRecordMap = useMemo(() => {
    const map = new Map<string, AttRecord>()
    records.forEach(r => map.set(r.date, r))
    return map
  }, [records])

  const calDays = useMemo(() => {
    const firstDay = new Date(calYear, calMonth, 1).getDay()
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate()
    const cells: (number | null)[] = Array(firstDay).fill(null)
    for (let d = 1; d <= daysInMonth; d++) cells.push(d)
    while (cells.length % 7 !== 0) cells.push(null)
    return cells
  }, [calYear, calMonth])

  // List filtered
  const subjects = useMemo(() => {
    const s = new Set(records.map(r => r.subject).filter(Boolean) as string[])
    return [...s].sort()
  }, [records])

  const months = useMemo(() => {
    const m = new Set(records.map(r => r.date.slice(0, 7)))
    return [...m].sort().reverse()
  }, [records])

  const filteredList = useMemo(() => records.filter(r => {
    if (monthFilter   !== 'all' && !r.date.startsWith(monthFilter))   return false
    if (subjectFilter !== 'all' && r.subject !== subjectFilter) return false
    return true
  }), [records, monthFilter, subjectFilter])

  const todayStr = new Date().toISOString().split('T')[0]

  function prevMonth() {
    if (calMonth === 0) { setCalMonth(11); setCalYear(y => y - 1) }
    else setCalMonth(m => m - 1)
  }
  function nextMonth() {
    if (calMonth === 11) { setCalMonth(0); setCalYear(y => y + 1) }
    else setCalMonth(m => m + 1)
  }

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse max-w-3xl mx-auto">
        <div className="h-20 bg-gray-200 rounded-xl" />
        <div className="h-64 bg-gray-200 rounded-xl" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex flex-col items-center py-16 text-center">
        <span className="text-4xl mb-3">⚠️</span>
        <p className="text-sm text-red-600">{error}</p>
      </div>
    )
  }

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <h1 className="text-xl font-bold text-gray-900">Attendance</h1>

      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total Classes', value: total,   color: 'text-gray-900' },
          { label: 'Present',       value: present, color: 'text-emerald-600' },
          { label: 'Absent',        value: absent,  color: 'text-red-600' },
          { label: 'Percentage',    value: attPct !== null ? `${attPct}%` : '—',
            color: attPct === null ? 'text-gray-500' : attPct >= 75 ? 'text-emerald-600' : attPct >= 60 ? 'text-amber-600' : 'text-red-600' },
        ].map(s => (
          <div key={s.label} className="bg-white border border-gray-200 rounded-xl p-4">
            <p className={`text-2xl font-bold tabular-nums ${s.color}`}>{s.value}</p>
            <p className="text-xs text-gray-500 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Progress bar */}
      {attPct !== null && (
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-medium text-gray-600">Overall Attendance</span>
            <span className={`text-xs font-bold ${
              attPct >= 75 ? 'text-emerald-600' : attPct >= 60 ? 'text-amber-600' : 'text-red-600'
            }`}>{attPct}%</span>
          </div>
          <div className="relative h-2.5 bg-gray-100 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${attPct}%`, background: attPct >= 75 ? '#10b981' : attPct >= 60 ? '#f59e0b' : '#ef4444' }}
            />
            {/* 75% threshold marker */}
            <div className="absolute top-0 bottom-0 w-0.5 bg-gray-400" style={{ left: '75%' }} />
          </div>
          {attPct < 75 && (
            <p className="text-xs text-red-600 mt-1.5 font-medium">⚠️ Below 75% minimum — contact your faculty</p>
          )}
        </div>
      )}

      {/* Legend */}
      <div className="flex items-center gap-4 flex-wrap">
        {[['present','bg-emerald-400'],['absent','bg-red-400'],['late','bg-amber-400'],['leave','bg-blue-400']].map(([s,c]) => (
          <div key={s} className="flex items-center gap-1.5">
            <div className={`w-3 h-3 rounded-sm ${c}`} />
            <span className="text-xs text-gray-600 capitalize">{s}</span>
          </div>
        ))}
      </div>

      {/* View toggle */}
      <div className="flex gap-2">
        {(['calendar','list'] as ViewMode[]).map(v => (
          <button key={v} onClick={() => setView(v)}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition capitalize ${
              view === v ? 'text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
            style={view === v ? { background: secondaryColor } : {}}>
            {v === 'calendar' ? '📅 Calendar' : '📋 List'}
          </button>
        ))}
      </div>

      {records.length === 0 ? (
        <div className="flex flex-col items-center py-16 text-center">
          <span className="text-5xl mb-4">📅</span>
          <h3 className="text-base font-semibold text-gray-800">No attendance records</h3>
          <p className="text-sm text-gray-500 mt-1 max-w-xs">Your attendance will appear here once classes begin</p>
        </div>
      ) : view === 'calendar' ? (
        // CALENDAR VIEW
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          {/* Month navigation */}
          <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100">
            <button onClick={prevMonth} className="p-1.5 rounded-lg hover:bg-gray-100 transition text-gray-600">←</button>
            <h2 className="text-sm font-semibold text-gray-900">{MONTHS[calMonth]} {calYear}</h2>
            <button onClick={nextMonth} className="p-1.5 rounded-lg hover:bg-gray-100 transition text-gray-600">→</button>
          </div>

          {/* Day headers */}
          <div className="grid grid-cols-7 border-b border-gray-100">
            {DAYS.map(d => (
              <div key={d} className="py-2 text-center text-xs font-semibold text-gray-400">{d}</div>
            ))}
          </div>

          {/* Date cells */}
          <div className="grid grid-cols-7">
            {calDays.map((day, i) => {
              if (!day) return <div key={i} className="h-10 sm:h-12" />
              const dateStr = `${calYear}-${String(calMonth+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`
              const rec = calRecordMap.get(dateStr)
              const isToday = dateStr === todayStr
              return (
                <button
                  key={i}
                  onClick={() => setTooltip(tooltip?.date === dateStr ? null : rec ?? null)}
                  className={`h-10 sm:h-12 flex items-center justify-center text-xs font-medium border transition
                    ${rec ? statusStyle(rec.status) : 'border-transparent text-gray-400 hover:bg-gray-50'}
                    ${isToday ? 'ring-2 ring-offset-1 ring-gray-400 font-bold' : ''}
                  `}
                >
                  {day}
                </button>
              )
            })}
          </div>

          {/* Tooltip */}
          {tooltip && (
            <div className="px-5 py-3 border-t border-gray-100 bg-gray-50 text-xs text-gray-700 space-y-0.5">
              <p className="font-semibold">📅 {new Date(tooltip.date).toLocaleDateString('en-IN', { weekday:'long', day:'numeric', month:'long' })}</p>
              <p>Status: <span className="capitalize font-medium">{tooltip.status}</span></p>
              {tooltip.subject     && <p>Subject: {tooltip.subject}</p>}
              {tooltip.lecture_slot && <p>Slot: {tooltip.lecture_slot}</p>}
            </div>
          )}
        </div>
      ) : (
        // LIST VIEW
        <div className="space-y-3">
          <div className="flex gap-2 flex-wrap">
            <select value={monthFilter} onChange={e => setMonthFilter(e.target.value)}
              className="text-xs border border-gray-200 rounded-lg px-3 py-1.5 text-gray-700 focus:outline-none">
              <option value="all">All Months</option>
              {months.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
            {subjects.length > 0 && (
              <select value={subjectFilter} onChange={e => setSubjectFilter(e.target.value)}
                className="text-xs border border-gray-200 rounded-lg px-3 py-1.5 text-gray-700 focus:outline-none">
                <option value="all">All Subjects</option>
                {subjects.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            )}
          </div>
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            {filteredList.length === 0 ? (
              <p className="text-center py-8 text-sm text-gray-400">No records for this filter</p>
            ) : (
              <div className="divide-y divide-gray-50">
                {filteredList.map(r => (
                  <div key={r.id} className="flex items-center justify-between px-4 py-3">
                    <div>
                      <p className="text-sm font-medium text-gray-900">
                        {new Date(r.date).toLocaleDateString('en-IN', { weekday:'short', day:'numeric', month:'short', year:'numeric' })}
                      </p>
                      <p className="text-xs text-gray-400">{r.subject ?? 'General'}{r.lecture_slot ? ` · ${r.lecture_slot}` : ''}</p>
                    </div>
                    <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border capitalize ${statusStyle(r.status)}`}>
                      {r.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
