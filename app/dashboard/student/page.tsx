'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { useGlobalConfig } from '@/context/GlobalConfigContext'
import MarqueeBanner from '@/components/ui/MarqueeBanner'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type FeeSummary = { total: number; paid: number; unpaid: number }
type NextClass = { subject: string | null; start_time: string; end_time: string; day_of_week: string } | null
type RecentAnnouncement = { id: string; title: string; created_at: string }

export default function StudentDashboardPage() {
  const { user } = useGlobalConfig()
  const [fees, setFees] = useState<FeeSummary | null>(null)
  const [attendancePct, setAttendancePct] = useState<number | null>(null)
  const [nextClass, setNextClass] = useState<NextClass>(null)
  const [announcements, setAnnouncements] = useState<RecentAnnouncement[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) return

    const load = async () => {
      // Get student row linked to this user
      const { data: studentData } = await supabase
        .from('students')
        .select('id')
        .eq('user_id', user.id)
        .single()

      const studentId = studentData?.id

      const days = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']
      const todayDay = days[new Date().getDay()]

      const [feesRes, attRes, ttRes, annRes] = await Promise.all([
        studentId
          ? supabase.from('fee_installments').select('amount, status').eq('student_id', studentId)
          : Promise.resolve({ data: [] }),
        studentId
          ? supabase.from('attendance').select('status').eq('student_id', studentId)
          : Promise.resolve({ data: [] }),
        supabase.from('timetables').select('subject, start_time, end_time, day_of_week')
          .eq('day_of_week', todayDay).eq('is_active', true).order('start_time').limit(1),
        supabase.from('announcements').select('id, title, created_at')
          .or('target_role.eq.student,target_role.is.null')
          .order('created_at', { ascending: false }).limit(3),
      ])

      // Fee summary
      const feeRows = (feesRes.data ?? []) as { amount: number; status: string }[]
      const total = feeRows.reduce((s, r) => s + Number(r.amount || 0), 0)
      const paid = feeRows.filter(r => r.status === 'PAID').reduce((s, r) => s + Number(r.amount || 0), 0)
      setFees({ total, paid, unpaid: total - paid })

      // Attendance %
      const attRows = (attRes.data ?? []) as { status: string }[]
      if (attRows.length > 0) {
        const present = attRows.filter(r => r.status === 'PRESENT').length
        setAttendancePct(Math.round((present / attRows.length) * 100))
      }

      // Next class today
      const ttRows = (ttRes.data ?? []) as { subject: string | null; start_time: string; end_time: string; day_of_week: string }[]
      setNextClass(ttRows[0] ?? null)

      // Announcements
      setAnnouncements((annRes.data ?? []) as RecentAnnouncement[])
      setLoading(false)
    }

    load()
  }, [user])

  const attColor = attendancePct === null ? 'text-gray-400' : attendancePct >= 75 ? 'text-green-600' : 'text-red-500'

  return (
    <div>
      <MarqueeBanner />

      <div className="p-6 max-w-4xl mx-auto">
        <h1 className="text-xl font-bold text-gray-800 mb-1">
          Hello, {user?.name ?? 'Student'} 👋
        </h1>
        <p className="text-sm text-gray-400 mb-6">
          {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })}
        </p>

        {loading ? (
          <div className="grid grid-cols-2 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-24 bg-gray-100 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : (
          <>
            {/* Summary cards */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6">
              <div className="bg-green-50 rounded-xl p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-green-700 opacity-70">Fees Paid</p>
                <p className="text-2xl font-bold text-green-700 mt-1">
                  ₹{fees?.paid.toLocaleString('en-IN') ?? '0'}
                </p>
                <p className="text-xs text-green-600 mt-1 opacity-60">
                  ₹{fees?.unpaid.toLocaleString('en-IN') ?? '0'} pending
                </p>
              </div>

              <div className="bg-blue-50 rounded-xl p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-blue-700 opacity-70">Attendance</p>
                <p className={`text-2xl font-bold mt-1 ${attColor}`}>
                  {attendancePct !== null ? `${attendancePct}%` : 'N/A'}
                </p>
                <p className="text-xs text-blue-600 mt-1 opacity-60">overall</p>
              </div>

              {nextClass ? (
                <div className="bg-yellow-50 rounded-xl p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-yellow-700 opacity-70">Next Class</p>
                  <p className="text-base font-bold text-yellow-700 mt-1">{nextClass.subject ?? 'Class'}</p>
                  <p className="text-xs text-yellow-600 mt-1 opacity-60">
                    {nextClass.start_time} – {nextClass.end_time}
                  </p>
                </div>
              ) : (
                <div className="bg-gray-50 rounded-xl p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 opacity-70">Next Class</p>
                  <p className="text-sm text-gray-400 mt-2">No class today</p>
                </div>
              )}
            </div>

            {/* Recent announcements */}
            {announcements.length > 0 && (
              <div className="bg-white border border-gray-200 rounded-xl p-4">
                <div className="flex justify-between items-center mb-3">
                  <h2 className="font-semibold text-gray-700 text-sm">Recent Announcements</h2>
                  <a href="/dashboard/student/announcements" className="text-xs text-teal-600 hover:underline">
                    View all →
                  </a>
                </div>
                <div className="space-y-2">
                  {announcements.map(a => (
                    <div key={a.id} className="flex justify-between items-start">
                      <p className="text-sm text-gray-700">{a.title}</p>
                      <p className="text-xs text-gray-400 ml-4 shrink-0">
                        {new Date(a.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}