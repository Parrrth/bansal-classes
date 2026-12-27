'use client'
// AUDIT FIX: switched from useStudent() → useStudentContext() to get `loaded` flag
// RULE: never fire data fetch until loaded===true; always render null-state when student===null
import { useEffect, useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useStudentContext } from '@/context/StudentContext'
import { useGlobalConfig } from '@/context/GlobalConfigContext'
import { WEEK_DAYS as DAYS_ORDER, workingDays } from '@/lib/workingDays'
import { studentAccent } from '@/lib/studentAccent'

type Slot = {
  id: string; day_of_week: string; start_time: string; end_time: string
  subject: string; faculty_name: string | null; room: string | null; notes: string | null
}

function fmtTime(t: string) {
  const [h, m] = t.split(':').map(Number)
  const ampm = h >= 12 ? 'PM' : 'AM'
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${ampm}`
}

function duration(start: string, end: string) {
  const [sh, sm] = start.split(':').map(Number)
  const [eh, em] = end.split(':').map(Number)
  const mins = (eh * 60 + em) - (sh * 60 + sm)
  if (mins <= 0) return ''
  const h = Math.floor(mins / 60), m = mins % 60
  return h > 0 && m > 0 ? `${h}h ${m}m` : h > 0 ? `${h}h` : `${m}m`
}

export default function TimetableContent() {
  const { student, loaded } = useStudentContext()
  const { config } = useGlobalConfig()
  const accent = studentAccent(config)

  const [savedSlots, setSlots] = useState<Slot[]>([])
  const slots = useMemo(() => {
    const days = workingDays(config?.working_days)
    return savedSlots.filter(s => days.includes(s.day_of_week))
  }, [savedSlots, config?.working_days])
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState<string | null>(null)

  const todayName = DAYS_ORDER[new Date().getDay() === 0 ? 6 : new Date().getDay() - 1]
  const [activeDay, setActiveDay] = useState(todayName)
  const [view, setView] = useState<'today' | 'week'>('today')

  const now = new Date()
  const nowMins = now.getHours() * 60 + now.getMinutes()

  useEffect(() => {
    // RULE: gate on loaded first, then student — prevents premature null return
    if (!loaded) return
    if (!student?.batch_id) { setLoading(false); return }
    const supabase = createClient()
    supabase
      .from('timetables')
      .select('id,day_of_week,start_time,end_time,subject,faculty_name,room,notes')
      .eq('batch_id', student.batch_id)
      .eq('is_active', true)
      .order('day_of_week')
      .order('start_time')
      .then(({ data, error: e }) => {
        if (e) setError('Could not load timetable.')
        else setSlots((data as Slot[]) ?? [])
        setLoading(false)
      })
  }, [loaded, student?.batch_id])

  const byDay = useMemo(() => {
    const m: Record<string, Slot[]> = {}
    DAYS_ORDER.forEach(d => (m[d] = []))
    slots.forEach(s => { if (m[s.day_of_week]) m[s.day_of_week].push(s) })
    return m
  }, [slots])

  const activeDays = DAYS_ORDER.filter(d => byDay[d]?.length > 0)

  function isInProgress(s: Slot) {
    if (s.day_of_week !== todayName) return false
    const [sh, sm] = s.start_time.split(':').map(Number)
    const [eh, em] = s.end_time.split(':').map(Number)
    return nowMins >= (sh * 60 + sm) && nowMins < (eh * 60 + em)
  }

  function isNext(s: Slot) {
    if (s.day_of_week !== todayName) return false
    const [sh, sm] = s.start_time.split(':').map(Number)
    return (sh * 60 + sm) > nowMins
  }

  function SlotCard({ s, showLive }: { s: Slot; showLive: boolean }) {
    const live = showLive && isInProgress(s)
    const next = showLive && !live && isNext(s)
    return (
      <div className={`bg-white border rounded-xl px-5 py-4 flex items-start gap-4 ${
        live ? 'border-amber-300 bg-amber-50/40 ring-1 ring-amber-300' : 'border-gray-200'
      }`}>
        <div className="flex-shrink-0 text-center min-w-[60px]">
          <p className="text-xs font-bold text-gray-700">{fmtTime(s.start_time)}</p>
          <p className="text-xs text-gray-400">{fmtTime(s.end_time)}</p>
          <span className="text-xs text-gray-300">{duration(s.start_time, s.end_time)}</span>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-semibold text-gray-900">{s.subject}</p>
            {live && (
              <span className="flex items-center gap-1 text-xs font-semibold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                In Progress
              </span>
            )}
            {next && (
              <span className="flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Next
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-x-3 mt-1">
            {s.faculty_name && <p className="text-xs text-gray-500">👤 {s.faculty_name}</p>}
            {s.room && <p className="text-xs text-gray-500">📍 {s.room}</p>}
          </div>
          {s.notes && <p className="text-xs text-gray-400 mt-1 italic">{s.notes}</p>}
        </div>
      </div>
    )
  }

  // RULE: skeleton while context OR data is loading
  if (!loaded || loading) return (
    <div className="space-y-4 max-w-3xl mx-auto">
      {[...Array(4)].map((_, i) => (
        <div key={i} className="h-20 bg-gray-200 rounded-xl animate-pulse" />
      ))}
    </div>
  )

  // RULE: explicit null-state — never silently render nothing
  if (!student) return (
    <div className="flex flex-col items-center justify-center h-48 gap-2 text-center">
      <p className="text-sm font-medium text-red-600">Student profile not found.</p>
      <p className="text-xs text-gray-500">Please contact your administrator.</p>
    </div>
  )

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Timetable</h1>
        <p className="text-sm text-gray-500 mt-0.5">Your weekly class schedule</p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-5 py-4 text-sm text-red-700">
          ⚠️ {error}
        </div>
      )}

      {slots.length === 0 ? (
        <div className="flex flex-col items-center py-16 text-center">
          <span className="text-5xl mb-4">🗓️</span>
          <h3 className="text-base font-semibold text-gray-800">No classes scheduled</h3>
          <p className="text-sm text-gray-500 mt-1 max-w-xs">Your admin will add your timetable soon</p>
        </div>
      ) : (
        <>
          <div className="flex gap-2">
            {(['today', 'week'] as const).map(v => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={`text-sm px-4 py-1.5 rounded-full font-medium border transition ${
                  view === v ? 'text-white border-transparent' : 'bg-white text-gray-600 border-gray-200'
                }`}
                style={view === v ? { backgroundColor: accent } : {}}
              >
                {v === 'today' ? `☀️ Today (${todayName})` : '📆 Full Week'}
              </button>
            ))}
          </div>

          {view === 'today' && (
            <div className="space-y-3">
              {byDay[todayName]?.length === 0 ? (
                <div className="bg-white border border-gray-200 rounded-2xl py-16 flex flex-col items-center">
                  <span className="text-4xl mb-3">🎉</span>
                  <p className="text-sm font-semibold text-gray-800">No classes today</p>
                  <p className="text-sm text-gray-400">Enjoy your day!</p>
                </div>
              ) : (
                byDay[todayName].map(s => <SlotCard key={s.id} s={s} showLive={true} />)
              )}
            </div>
          )}

          {view === 'week' && (
            <>
              <div className="flex gap-1.5 flex-wrap">
                {activeDays.map(d => (
                  <button
                    key={d}
                    onClick={() => setActiveDay(d)}
                    className={`text-xs px-3 py-1.5 rounded-full font-medium border transition ${
                      activeDay === d ? 'text-white border-transparent' : 'bg-white text-gray-600 border-gray-200'
                    }`}
                    style={activeDay === d ? { backgroundColor: accent } : {}}
                  >
                    {d === todayName ? `${d} •` : d}
                  </button>
                ))}
              </div>
              <div className="space-y-3">
                {byDay[activeDay]?.map(s => (
                  <SlotCard key={s.id} s={s} showLive={activeDay === todayName} />
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  )
}
