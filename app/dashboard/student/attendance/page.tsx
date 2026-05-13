'use client'

import { useEffect, useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useStudent } from '@/context/StudentContext'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

type Attendance = {
  id: string
  date: string
  status: 'present' | 'absent' | 'late' | 'leave'
  lecture_slot: string | null
  subject: string | null
}

const STATUS_STYLES = {
  present: 'bg-emerald-50 border-emerald-400 text-emerald-700',
  absent:  'bg-red-50 border-red-400 text-red-700',
  late:    'bg-amber-50 border-amber-400 text-amber-700',
  leave:   'bg-blue-50 border-blue-400 text-blue-700',
}

const STATUS_DOT = {
  present: 'bg-emerald-500',
  absent:  'bg-red-500',
  late:    'bg-amber-500',
  leave:   'bg-blue-500',
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December']

export default function AttendancePage() {
  const student = useStudent()
  const config  = useGlobalConfig()
  const accent  = config?.secondary_color ?? '#059669'

  const [records, setRecords]     = useState<Attendance[]>([])
  const [loading, setLoading]     = useState(true)
  const [error, setError]         = useState<string | null>(null)
  const [view, setView]           = useState<'calendar' | 'list'>('calendar')
  const [popup, setPopup]         = useState<Attendance | null>(null)
  const [monthFilter, setMonthFilter] = useState<string>('')
  const [subjectFilter, setSubjectFilter] = useState<string>('')

  const today   = new Date()
  const [calYear,  setCalYear]  = useState(today.getFullYear())
  const [calMonth, setCalMonth] = useState(today.getMonth())

  useEffect(() => {
    if (!student) return
    const supabase = createClient()
    supabase
      .from('attendance')
      .select('id, date, status, lecture_slot, subject')
      .eq('student_id', student.id)
      .order('date', { ascending: false })
      .then(({ data, error: e }) => {
        if (e) { setError('Could not load attendance. Please refresh.'); setLoading(false); return }
        setRecords((data as Attendance[]) ?? [])
        setLoading(false)
      })
  }, [student])

  // Stats
  const stats = useMemo(() => {
    const total   = records.filter(r => r.status !== 'leave').length
    const present = records.filter(r => r.status === 'present' || r.status === 'late').length
    const absent  = records.filter(r => r.status === 'absent').length
    const pct     = total > 0 ? Math.round((present / total) * 100) : 0
    return { total, present, absent, pct }
  }, [records])

  // Calendar data
  const byDate = useMemo(() => {
    const m: Record<string, Attendance> = {}
    records.forEach(r => { m[r.date] = r })
    return m
  }, [records])

  function daysInMonth(y: number, m: number) { return new Date(y, m + 1, 0).getDate() }
  function firstDayOfMonth(y: number, m: number) {
    let d = new Date(y, m, 1).getDay(); return d === 0 ? 6 : d - 1 // Mon=0
  }

  const calDays   = daysInMonth(calYear, calMonth)
  const startPad  = firstDayOfMonth(calYear, calMonth)
  const todayStr  = today.toISOString().split('T')[0]

  // Subject list
  const subjects = useMemo(() => [...new Set(records.map(r => r.subject).filter(Boolean))], [records])

  // List filter
  const filtered = useMemo(() => {
    return records.filter(r => {
      if (monthFilter && !r.date.startsWith(monthFilter)) return false
      if (subjectFilter && r.subject !== subjectFilter) return false
      return true
    })
  }, [records, monthFilter, subjectFilter])

  // Month options for filter
  const monthOptions = useMemo(() => {
    const set = new Set<string>()
    records.forEach(r => set.add(r.date.slice(0, 7)))
    return [...set].sort().reverse()
  }, [records])

  const prevMonth = () => {
    if (calMonth === 0) { setCalYear(y => y - 1); setCalMonth(11) }
    else setCalMonth(m => m - 1)
  }
  const nextMonth = () => {
    if (calMonth === 11) { setCalYear(y => y + 1); setCalMonth(0) }
    else setCalMonth(m => m + 1)
  }

  if (loading) return (
    <div className="space-y-4 max-w-3xl mx-auto">
      {[...Array(4)].map((_, i) => <div key={i} className="h-20 bg-gray-200 rounded-xl animate-pulse" />)}
    </div>
  )

  return (
    <div className="space-y-5 max-w-3xl mx-auto">

      <div>
        <h1 className="text-xl font-bold text-gray-900">Attendance</h1>
        <p className="text-sm text-gray-500 mt-0.5">Track your class attendance record</p>
      </div>

      {error && <div className="bg-red-50 border border-red-200 rounded-xl px-5 py-4 text-sm text-red-700">⚠️ {error}</div>}

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total Classes', value: stats.total, color: 'text-gray-900' },
          { label: 'Present', value: stats.present, color: 'text-emerald-600' },
          { label: 'Absent',  value: stats.absent,  color: 'text-red-600' },
          { label: 'Percentage', value: `${stats.pct}%`, color: stats.pct >= 75 ? 'text-emerald-600' : 'text-red-600' },
        ].map(s => (
          <div key={s.label} className="bg-white border border-gray-200 rounded-xl p-4 text-center">
            <p className={`text-2xl font-bold tabular-nums ${s.color}`}>{s.value}</p>
            <p className="text-xs text-gray-500 mt-1">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Progress bar */}
      <div className="bg-white border border-gray-200 rounded-xl px-5 py-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-gray-700">Attendance Rate</span>
          <span className={`text-sm font-bold ${stats.pct >= 75 ? 'text-emerald-600' : 'text-red-600'}`}>{stats.pct}%</span>
        </div>
        <div className="relative h-3 bg-gray-100 rounded-full overflow-hidden">
          <div className="h-full rounded-full transition-all" style={{ width: `${stats.pct}%`, backgroundColor: stats.pct >= 75 ? '#059669' : '#dc2626' }} />
          {/* 75% marker */}
          <div className="absolute top-0 h-full w-0.5 bg-gray-400" style={{ left: '75%' }} />
        </div>
        <p className="text-xs text-gray-400 mt-1">75% minimum required ↓</p>
      </div>

      {/* View Toggle */}
      <div className="flex gap-2">
        {(['calendar','list'] as const).map(v => (
          <button key={v} onClick={() => setView(v)}
            className={`text-sm px-4 py-1.5 rounded-full font-medium border transition ${
              view === v ? 'text-white border-transparent' : 'bg-white text-gray-600 border-gray-200'
            }`}
            style={view === v ? { backgroundColor: accent, borderColor: accent } : {}}>
            {v === 'calendar' ? '📅 Calendar' : '📝 List'}
          </button>
        ))}
      </div>

      {/* Calendar View */}
      {view === 'calendar' && (
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
          {/* Month Nav */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <button onClick={prevMonth} className="p-1.5 hover:bg-gray-100 rounded-lg text-gray-500 transition">←</button>
            <h2 className="text-sm font-semibold text-gray-900">{MONTHS[calMonth]} {calYear}</h2>
            <button onClick={nextMonth} className="p-1.5 hover:bg-gray-100 rounded-lg text-gray-500 transition">→</button>
          </div>

          {/* Day headers */}
          <div className="grid grid-cols-7 border-b border-gray-100">
            {DAYS.map(d => (
              <div key={d} className="py-2 text-center text-xs font-medium text-gray-400">{d}</div>
            ))}
          </div>

          {/* Calendar grid */}
          <div className="grid grid-cols-7">
            {[...Array(startPad)].map((_, i) => <div key={`pad-${i}`} className="aspect-square" />)}
            {[...Array(calDays)].map((_, i) => {
              const day = i + 1
              const dateStr = `${calYear}-${String(calMonth+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`
              const rec = byDate[dateStr]
              const isToday = dateStr === todayStr
              return (
                <button
                  key={day}
                  onClick={() => rec && setPopup(rec)}
                  className={`aspect-square flex items-center justify-center text-xs font-medium border transition relative ${
                    rec ? STATUS_STYLES[rec.status] + ' border cursor-pointer hover:opacity-80' : 'border-transparent text-gray-500 cursor-default'
                  } ${isToday ? 'ring-2 ring-offset-1 ring-blue-400 font-bold' : ''}`}
                >
                  {day}
                  {rec && <span className={`absolute bottom-0.5 right-0.5 w-1.5 h-1.5 rounded-full ${STATUS_DOT[rec.status]}`} />}
                </button>
              )
            })}
          </div>

          {/* Legend */}
          <div className="flex flex-wrap gap-3 px-5 py-4 border-t border-gray-100">
            {Object.entries({ present: 'Present', absent: 'Absent', late: 'Late', leave: 'Leave' }).map(([k, v]) => (
              <div key={k} className="flex items-center gap-1.5">
                <span className={`w-3 h-3 rounded-sm border ${STATUS_STYLES[k as keyof typeof STATUS_STYLES]}`} />
                <span className="text-xs text-gray-500">{v}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Popup */}
      {popup && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={() => setPopup(null)}>
          <div className="bg-white rounded-2xl p-5 max-w-xs w-full" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-gray-900">{new Date(popup.date).toLocaleDateString('en-IN', { day:'numeric',month:'long',year:'numeric' })}</h3>
              <button onClick={() => setPopup(null)} className="text-gray-400 hover:text-gray-600">✕</button>
            </div>
            <div className="space-y-2">
              <p className="text-sm"><span className="text-gray-500">Status:</span> <span className={`font-semibold capitalize`}>{popup.status}</span></p>
              {popup.subject && <p className="text-sm"><span className="text-gray-500">Subject:</span> {popup.subject}</p>}
              {popup.lecture_slot && <p className="text-sm"><span className="text-gray-500">Slot:</span> {popup.lecture_slot}</p>}
            </div>
          </div>
        </div>
      )}

      {/* List View */}
      {view === 'list' && (
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex flex-wrap gap-3">
            <select value={monthFilter} onChange={e => setMonthFilter(e.target.value)}
              className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none">
              <option value="">All Months</option>
              {monthOptions.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
            <select value={subjectFilter} onChange={e => setSubjectFilter(e.target.value)}
              className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none">
              <option value="">All Subjects</option>
              {subjects.map(s => <option key={s} value={s!}>{s}</option>)}
            </select>
          </div>
          {filtered.length === 0 ? (
            <div className="py-16 text-center">
              <span className="text-4xl">📅</span>
              <p className="text-sm font-medium text-gray-500 mt-3">No attendance records found</p>
              <p className="text-xs text-gray-400 mt-1">Your attendance will appear here once classes begin</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {filtered.map(r => (
                <div key={r.id} className="flex items-center justify-between px-5 py-3">
                  <div>
                    <p className="text-sm font-medium text-gray-800">
                      {new Date(r.date).toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short'})}
                    </p>
                    <p className="text-xs text-gray-400">{[r.subject, r.lecture_slot].filter(Boolean).join(' · ')}</p>
                  </div>
                  <span className={`text-xs font-semibold px-3 py-1 rounded-full border capitalize ${
                    STATUS_STYLES[r.status]
                  }`}>{r.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
