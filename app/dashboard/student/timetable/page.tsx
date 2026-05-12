'use client'

import { useEffect, useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useStudent } from '@/context/StudentContext'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

const supabase = createClient()

type Slot = {
  id: string; day_of_week: string; start_time: string; end_time: string
  subject: string; faculty_name: string | null; room: string | null; notes: string | null
}

const DAY_ORDER = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']

function formatTime(t: string) {
  const [h, m] = t.split(':').map(Number)
  const ampm = h >= 12 ? 'PM' : 'AM'
  const hour = h % 12 || 12
  return `${hour}:${String(m).padStart(2,'0')} ${ampm}`
}

function durationMins(start: string, end: string) {
  const [sh, sm] = start.split(':').map(Number)
  const [eh, em] = end.split(':').map(Number)
  return (eh * 60 + em) - (sh * 60 + sm)
}

function nowMins() {
  const n = new Date()
  return n.getHours() * 60 + n.getMinutes()
}

function isInProgress(start: string, end: string) {
  const now = nowMins()
  const [sh, sm] = start.split(':').map(Number)
  const [eh, em] = end.split(':').map(Number)
  return now >= sh * 60 + sm && now < eh * 60 + em
}

function isNext(start: string) {
  const now = nowMins()
  const [sh, sm] = start.split(':').map(Number)
  return sh * 60 + sm > now
}

export default function TimetablePage() {
  const student = useStudent()
  const { config } = useGlobalConfig()
  const secondaryColor = config?.secondary_color ?? '#059669'

  const [slots,   setSlots]   = useState<Slot[]>([])
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState<string | null>(null)
  const [tab,     setTab]     = useState<'today' | 'week'>('today')

  const todayName = DAY_ORDER[new Date().getDay() === 0 ? 6 : new Date().getDay() - 1]

  useEffect(() => {
    if (!student?.batch_id) return
    supabase
      .from('timetables')
      .select('id, day_of_week, start_time, end_time, subject, faculty_name, room, notes')
      .eq('batch_id', student.batch_id)
      .eq('is_active', true)
      .order('day_of_week')
      .order('start_time')
      .then(({ data, error: e }) => {
        if (e) { setError('Could not load timetable. Please refresh.'); setLoading(false); return }
        setSlots((data ?? []) as Slot[])
        setLoading(false)
      })
  }, [student])

  const grouped = useMemo(() => {
    const map = new Map<string, Slot[]>()
    DAY_ORDER.forEach(d => map.set(d, []))
    slots.forEach(s => {
      if (!map.has(s.day_of_week)) map.set(s.day_of_week, [])
      map.get(s.day_of_week)!.push(s)
    })
    return map
  }, [slots])

  const todaySlots = grouped.get(todayName) ?? []
  const nextSlotIdx = todaySlots.findIndex(s => isNext(s.start_time))

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse max-w-3xl mx-auto">
        <div className="h-10 bg-gray-200 rounded-full w-48" />
        {[...Array(3)].map((_,i) => <div key={i} className="h-24 bg-gray-200 rounded-xl" />)}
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

  function SlotCard({ s, isToday, showLive }: { s: Slot; isToday?: boolean; showLive?: boolean }) {
    const dur = durationMins(s.start_time, s.end_time)
    const live = showLive && isToday && isInProgress(s.start_time, s.end_time)
    const next = showLive && isToday && !live && isNext(s.start_time)
    return (
      <div className={`rounded-xl border p-4 transition ${
        live ? 'border-amber-300 bg-amber-50' :
        next ? 'border-gray-300 bg-white' :
        'border-gray-200 bg-white'
      }`}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              {live && (
                <span className="flex items-center gap-1 text-xs font-semibold text-amber-700">
                  <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                  In Progress
                </span>
              )}
              {next && nextSlotIdx !== -1 && todaySlots.indexOf(s) === nextSlotIdx && (
                <span className="text-xs font-semibold text-emerald-700">▶ Next</span>
              )}
            </div>
            <p className="text-sm font-semibold text-gray-900 mt-0.5">{s.subject}</p>
            {s.faculty_name && <p className="text-xs text-gray-500">{s.faculty_name}</p>}
            {s.room && <p className="text-xs text-gray-400">📍 {s.room}</p>}
            {s.notes && <p className="text-xs text-gray-400 italic mt-0.5">{s.notes}</p>}
          </div>
          <div className="text-right flex-shrink-0">
            <span className="text-xs font-semibold bg-gray-100 text-gray-700 px-2.5 py-1 rounded-full">
              {formatTime(s.start_time)}
            </span>
            <p className="text-[10px] text-gray-400 mt-1">{dur} min</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-900">Timetable</h1>
        <span className="text-xs text-gray-500 font-medium">{todayName}</span>
      </div>

      {slots.length === 0 ? (
        <div className="flex flex-col items-center py-16 text-center">
          <span className="text-5xl mb-4">🗓️</span>
          <h3 className="text-base font-semibold text-gray-800">No classes scheduled</h3>
          <p className="text-sm text-gray-500 mt-1 max-w-xs">Your admin will add your timetable soon</p>
        </div>
      ) : (
        <>
          {/* Tabs */}
          <div className="flex gap-2">
            {([['today', '🕒 Today'], ['week', '📅 Full Week']] as const).map(([v, label]) => (
              <button key={v} onClick={() => setTab(v)}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                  tab === v ? 'text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
                style={tab === v ? { background: secondaryColor } : {}}>
                {label}
              </button>
            ))}
          </div>

          {tab === 'today' ? (
            <div className="space-y-3">
              {todaySlots.length === 0 ? (
                <div className="flex flex-col items-center py-12 text-center">
                  <span className="text-4xl mb-3">🎉</span>
                  <p className="text-sm font-semibold text-gray-700">No classes today!</p>
                  <p className="text-xs text-gray-400 mt-1">Enjoy your day off</p>
                </div>
              ) : (
                todaySlots.map(s => (
                  <SlotCard key={s.id} s={s} isToday showLive />
                ))
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {DAY_ORDER.map(day => {
                const daySlots = grouped.get(day) ?? []
                if (daySlots.length === 0) return null
                const isToday = day === todayName
                return (
                  <div key={day}>
                    <div className={`flex items-center gap-2 mb-2`}>
                      <h2 className={`text-sm font-semibold ${
                        isToday ? 'text-white' : 'text-gray-700'
                      } px-3 py-1 rounded-full`}
                        style={isToday ? { background: secondaryColor } : {}}>
                        {day}
                      </h2>
                      {isToday && <span className="text-xs text-gray-500">Today</span>}
                    </div>
                    <div className="space-y-2">
                      {daySlots.map(s => <SlotCard key={s.id} s={s} isToday={isToday} showLive={isToday} />)}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}
    </div>
  )
}
