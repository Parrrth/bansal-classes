'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

type TimetableEntry = {
  id: string
  day_of_week: string
  start_time: string
  end_time: string
  subject: string | null
  room: string | null
  notes: string | null
}

type StudentRow = { batch_id: string | null }

export default function StudentTimetablePage() {
  const { user } = useGlobalConfig()
  const [entries, setEntries] = useState<TimetableEntry[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      if (!user) return

      const { data: studentData } = await supabase
        .from('students')
        .select('batch_id')
        .eq('id', user.id)
        .single()

      const student = studentData as StudentRow | null
      if (!student?.batch_id) { setLoading(false); return }

      const { data } = await supabase
        .from('timetables')
        .select('id, day_of_week, start_time, end_time, subject, room, notes')
        .eq('batch_id', student.batch_id)
        .eq('is_active', true)
        .order('start_time')

      setEntries((data ?? []) as TimetableEntry[])
      setLoading(false)
    }
    load()
  }, [user])

  const grouped = DAYS.reduce<Record<string, TimetableEntry[]>>((acc, day) => {
    acc[day] = entries.filter(e => e.day_of_week === day)
    return acc
  }, {})

  const today = new Date().toLocaleDateString('en-US', { weekday: 'long' })

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-800 mb-6">My Timetable</h1>

      {loading ? (
        <div className="space-y-4">{[...Array(3)].map((_, i) => <div key={i} className="h-24 bg-gray-100 rounded-xl animate-pulse" />)}</div>
      ) : entries.length === 0 ? (
        <p className="text-center text-gray-400 py-10">No timetable available yet. Check back later.</p>
      ) : (
        <div className="space-y-4">
          {DAYS.map(day => grouped[day].length > 0 && (
            <div key={day} className={`rounded-xl border overflow-hidden ${day === today ? 'border-teal-400 shadow-sm' : 'border-gray-200'}`}>
              <div className={`px-4 py-2 text-sm font-semibold flex items-center gap-2 ${day === today ? 'bg-teal-600 text-white' : 'bg-gray-50 text-gray-600'}`}>
                {day}
                {day === today && <span className="text-xs bg-white text-teal-700 px-2 py-0.5 rounded-full font-medium">Today</span>}
              </div>
              <ul className="divide-y divide-gray-100 bg-white">
                {grouped[day].map(entry => (
                  <li key={entry.id} className="px-4 py-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="text-sm font-medium text-gray-800">
                          {entry.subject ?? 'Class'}
                        </p>
                        {(entry.room || entry.notes) && (
                          <p className="text-xs text-gray-400 mt-0.5">
                            {entry.room && `Room ${entry.room}`}
                            {entry.room && entry.notes && ' · '}
                            {entry.notes}
                          </p>
                        )}
                      </div>
                      <span className="text-xs text-gray-500 tabular-nums whitespace-nowrap">
                        {entry.start_time} – {entry.end_time}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}