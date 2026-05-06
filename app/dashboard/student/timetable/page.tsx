// app/dashboard/student/timetable/page.tsx
'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type Slot = {
  id: string
  day_of_week: string
  start_time: string
  end_time: string
  subject: string
  faculty_name: string | null
  room: string | null
  notes: string | null
  is_active: boolean
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

const DAY_COLORS: Record<string, string> = {
  Monday:    'bg-blue-50 border-blue-100',
  Tuesday:   'bg-purple-50 border-purple-100',
  Wednesday: 'bg-green-50 border-green-100',
  Thursday:  'bg-amber-50 border-amber-100',
  Friday:    'bg-red-50 border-red-100',
  Saturday:  'bg-teal-50 border-teal-100',
  Sunday:    'bg-gray-50 border-gray-200',
}

export default function StudentTimetablePage() {
  const [slots, setSlots] = useState<Slot[]>([])
  const [loading, setLoading] = useState(true)
  const [batchName, setBatchName] = useState<string | null>(null)

  const today = DAYS[new Date().getDay() === 0 ? 6 : new Date().getDay() - 1]

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { setLoading(false); return }

      const { data: studentData } = await supabase
        .from('students')
        .select('id, batch_id, batches(name)')
        .eq('auth_user_id', user.id)
        .single()

      if (!studentData?.batch_id) { setLoading(false); return }

      setBatchName((studentData as any).batches?.name ?? null)

      const { data } = await supabase
        .from('timetables')
        .select('id, day_of_week, start_time, end_time, subject, faculty_name, room, notes, is_active')
        .eq('batch_id', studentData.batch_id)
        .eq('is_active', true)
        .order('start_time')

      setSlots(data ?? [])
      setLoading(false)
    }
    load()
  }, [])

  // Group by day
  const byDay: Record<string, Slot[]> = {}
  for (const slot of slots) {
    if (!byDay[slot.day_of_week]) byDay[slot.day_of_week] = []
    byDay[slot.day_of_week].push(slot)
  }

  const activeDays = DAYS.filter(d => byDay[d]?.length > 0)

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Timetable</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {batchName ? `Batch: ${batchName}` : 'Your weekly class schedule'}
          </p>
        </div>
        <div className="text-xs text-gray-500 bg-blue-50 border border-blue-100
                        px-3 py-1.5 rounded-lg font-medium">
          Today: {today}
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-32 bg-white border border-gray-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : !slots.length ? (
        <div className="bg-white border border-gray-200 rounded-xl py-16
                        flex flex-col items-center text-gray-400">
          <span className="text-4xl mb-3">🗓</span>
          <p className="text-sm font-medium text-gray-500">
            {batchName ? 'No classes scheduled yet' : 'You are not assigned to a batch'}
          </p>
          <p className="text-xs mt-1 text-gray-400">
            {batchName
              ? 'Your admin will add the timetable soon'
              : 'Contact admin to be assigned to a batch'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {activeDays.map(day => (
            <div key={day}
                 className={`border rounded-xl overflow-hidden
                             ${day === today ? 'ring-2 ring-blue-500 ring-offset-1' : ''}`}>
              {/* Day header */}
              <div className={`px-4 py-2.5 border-b flex items-center justify-between
                               ${DAY_COLORS[day] ?? 'bg-gray-50 border-gray-200'}`}>
                <span className="text-sm font-semibold text-gray-800">{day}</span>
                {day === today && (
                  <span className="text-xs bg-blue-700 text-white px-2 py-0.5 rounded-full font-medium">
                    Today
                  </span>
                )}
                <span className="text-xs text-gray-500 ml-auto mr-0">
                  {byDay[day].length} class{byDay[day].length !== 1 ? 'es' : ''}
                </span>
              </div>

              {/* Slots */}
              <div className="bg-white divide-y divide-gray-50">
                {byDay[day].map(slot => (
                  <div key={slot.id}
                       className="flex items-center gap-4 px-4 py-3 hover:bg-gray-50 transition">
                    {/* Time */}
                    <div className="flex-shrink-0 w-28 text-xs text-gray-600 font-medium tabular-nums">
                      {formatTime(slot.start_time)} – {formatTime(slot.end_time)}
                    </div>

                    {/* Subject */}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-gray-900">{slot.subject}</p>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap text-xs text-gray-500">
                        {slot.faculty_name && <span>👤 {slot.faculty_name}</span>}
                        {slot.room && <span>📍 {slot.room}</span>}
                      </div>
                    </div>

                    {/* Duration */}
                    <div className="flex-shrink-0 text-xs text-gray-400 tabular-nums">
                      {getDuration(slot.start_time, slot.end_time)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function formatTime(time: string) {
  const [h, m] = time.split(':').map(Number)
  const ampm = h >= 12 ? 'PM' : 'AM'
  const hour = h % 12 || 12
  return `${hour}:${String(m).padStart(2, '0')} ${ampm}`
}

function getDuration(start: string, end: string) {
  const [sh, sm] = start.split(':').map(Number)
  const [eh, em] = end.split(':').map(Number)
  const mins = (eh * 60 + em) - (sh * 60 + sm)
  if (mins < 60) return `${mins}m`
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return m > 0 ? `${h}h ${m}m` : `${h}h`
}