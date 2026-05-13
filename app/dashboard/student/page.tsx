'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'
import { useStudent } from '@/context/StudentContext'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

type Announcement = { id: string; title: string; body: string | null; is_pinned: boolean; created_at: string; priority: number }
type FeeInstallment = { id: string; status: string; amount: number; due_date: string }
type Attendance = { status: string }
type Exam = { id: string; name: string; date: string | null }
type MarkRow = { marks_obtained: number | null; exam_subjects: { max_marks: number } }
type TimetableSlot = { subject: string; start_time: string; end_time: string; faculty_name: string | null }

export default function StudentDashboard() {
  const student = useStudent()
  const config  = useGlobalConfig()
  const accent  = config?.secondary_color ?? '#059669'

  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [fees, setFees]                   = useState<FeeInstallment[]>([])
  const [attendance, setAttendance]       = useState<Attendance[]>([])
  const [todaySlots, setTodaySlots]       = useState<TimetableSlot[]>([])
  const [upcomingExam, setUpcomingExam]   = useState<Exam | null>(null)
  const [lastScore, setLastScore]         = useState<number | null>(null)
  const [loading, setLoading]             = useState(true)

  const todayName = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][new Date().getDay()]

  useEffect(() => {
    if (!student) return
    const supabase = createClient()

    Promise.all([
      // Announcements (fix: use batch_id not student.id)
      supabase
        .from('announcements')
        .select('id, title, body, is_pinned, created_at, priority')
        .or(`target_role.in.(student,all),target_role.is.null`)
        .or(`target_batch_id.eq.${student.batch_id ?? 'null'},target_batch_id.is.null`)
        .eq('is_draft', false)
        .order('is_pinned', { ascending: false })
        .order('priority',  { ascending: false })
        .order('created_at', { ascending: false })
        .limit(5),

      // Fees
      supabase.from('fee_installments').select('id, status, amount, due_date').eq('student_id', student.id),

      // Attendance
      supabase.from('attendance').select('status').eq('student_id', student.id),

      // Today timetable
      student.batch_id
        ? supabase.from('timetables').select('subject, start_time, end_time, faculty_name').eq('batch_id', student.batch_id).eq('day_of_week', todayName).eq('is_active', true).order('start_time')
        : Promise.resolve({ data: [] }),

      // Upcoming exam
      fetch('/api/student/upcoming-exams').then(r => r.json()),
    ]).then(([ann, fee, att, tt, upExams]) => {
      setAnnouncements((ann.data as Announcement[]) ?? [])
      setFees((fee.data as FeeInstallment[]) ?? [])
      setAttendance((att.data as Attendance[]) ?? [])
      setTodaySlots((tt.data as TimetableSlot[]) ?? [])
      setUpcomingExam(Array.isArray(upExams) && upExams.length > 0 ? upExams[0] : null)
      setLoading(false)
    })

    // Last exam score
    supabase
      .from('marks')
      .select('marks_obtained, exam_subjects(max_marks)')
      .eq('student_id', student.id)
      .order('created_at', { ascending: false })
      .limit(6)
      .then(({ data }) => {
        const rows = (data as any[]) ?? []
        if (rows.length > 0) {
          const total = rows.reduce((s: number, m: any) => s + (m.marks_obtained ?? 0), 0)
          const max   = rows.reduce((s: number, m: any) => s + (m.exam_subjects?.max_marks ?? 0), 0)
          if (max > 0) setLastScore(Math.round((total / max) * 100))
        }
      })
  }, [student])

  const overdueFees    = fees.filter(f => f.status === 'overdue' || (f.status === 'pending' && new Date(f.due_date) < new Date()))
  const pendingFees    = fees.filter(f => f.status === 'pending' || f.status === 'overdue')
  const attTotal       = attendance.filter(a => a.status !== 'leave').length
  const attPresent     = attendance.filter(a => a.status === 'present' || a.status === 'late').length
  const attPct         = attTotal > 0 ? Math.round((attPresent / attTotal) * 100) : null
  const lowAttendance  = attPct !== null && attPct < 75

  const today = new Date()
  const dateStr = today.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  function getInitials(name: string) {
    return name.split(' ').map((w: string) => w[0]).slice(0, 2).join('').toUpperCase()
  }

  if (!student || loading) return (
    <div className="space-y-4 max-w-3xl mx-auto animate-pulse">
      <div className="h-36 bg-gray-200 rounded-2xl" />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">{[...Array(4)].map((_,i) => <div key={i} className="h-20 bg-gray-200 rounded-xl" />)}</div>
      <div className="h-40 bg-gray-200 rounded-2xl" />
    </div>
  )

  return (
    <div className="space-y-5 max-w-3xl mx-auto pb-20 lg:pb-0">

      {/* Welcome Banner */}
      <div className="rounded-2xl p-6 text-white relative overflow-hidden"
           style={{ background: `linear-gradient(135deg, ${accent}dd, ${accent})` }}>
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center text-sm font-bold">
              {student.profile_image_url
                ? <img src={student.profile_image_url} alt="" className="w-full h-full object-cover rounded-xl" />
                : getInitials(student.name)
              }
            </div>
            <div>
              <p className="text-xs text-white/70">Welcome back</p>
              <p className="text-lg font-bold leading-tight">{student.name}</p>
            </div>
          </div>
          <p className="text-xs text-white/70">{student.batch_name} · {dateStr}</p>
        </div>
      </div>

      {/* Alert row */}
      {(overdueFees.length > 0 || upcomingExam || lowAttendance) && (
        <div className="space-y-2">
          {overdueFees.length > 0 && (
            <div className="bg-red-50 border border-red-200 rounded-xl px-5 py-3 flex items-center gap-3">
              <span>🚨</span>
              <p className="text-sm text-red-700 font-medium">
                {overdueFees.length} fee installment{overdueFees.length > 1 ? 's are' : ' is'} overdue.
                <Link href="/dashboard/student/fees" className="ml-1 underline">View fees →</Link>
              </p>
            </div>
          )}
          {upcomingExam && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-3 flex items-center gap-3">
              <span>📝</span>
              <p className="text-sm text-amber-700 font-medium">
                Upcoming: {upcomingExam.name}
                {upcomingExam.date && ` — ${new Date(upcomingExam.date).toLocaleDateString('en-IN',{day:'numeric',month:'short'})}`}
              </p>
            </div>
          )}
          {lowAttendance && (
            <div className="bg-orange-50 border border-orange-200 rounded-xl px-5 py-3 flex items-center gap-3">
              <span>⚠️</span>
              <p className="text-sm text-orange-700 font-medium">
                Attendance is {attPct}% — below the 75% requirement.
                <Link href="/dashboard/student/attendance" className="ml-1 underline">View attendance →</Link>
              </p>
            </div>
          )}
        </div>
      )}

      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Attendance', value: attPct !== null ? `${attPct}%` : '—', href: '/dashboard/student/attendance', color: attPct && attPct < 75 ? 'text-red-600' : 'text-emerald-600' },
          { label: 'Pending Fees', value: pendingFees.length || '—', href: '/dashboard/student/fees', color: pendingFees.length > 0 ? 'text-amber-600' : 'text-gray-900' },
          { label: 'Last Score', value: lastScore !== null ? `${lastScore}%` : '—', href: '/dashboard/student/exams', color: 'text-blue-600' },
          { label: 'Today Classes', value: todaySlots.length || '—', href: '/dashboard/student/timetable', color: 'text-gray-900' },
        ].map(s => (
          <Link key={s.label} href={s.href}
            className="bg-white border border-gray-200 rounded-xl p-4 text-center hover:shadow-sm transition">
            <p className={`text-2xl font-bold tabular-nums ${s.color}`}>{s.value}</p>
            <p className="text-xs text-gray-500 mt-1">{s.label}</p>
          </Link>
        ))}
      </div>

      {/* Today's Classes */}
      {todaySlots.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900">☀️ Today’s Classes</h2>
            <Link href="/dashboard/student/timetable" className="text-xs font-medium" style={{ color: accent }}>View all →</Link>
          </div>
          <div className="divide-y divide-gray-50">
            {todaySlots.slice(0, 4).map((s, i) => (
              <div key={i} className="flex items-center justify-between px-5 py-3">
                <div>
                  <p className="text-sm font-medium text-gray-800">{s.subject}</p>
                  {s.faculty_name && <p className="text-xs text-gray-400">{s.faculty_name}</p>}
                </div>
                <p className="text-xs text-gray-500 font-mono">
                  {s.start_time.slice(0,5)} – {s.end_time.slice(0,5)}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Announcements */}
      {announcements.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900">📢 Announcements</h2>
            <Link href="/dashboard/student/announcements" className="text-xs font-medium" style={{ color: accent }}>View all →</Link>
          </div>
          <div className="divide-y divide-gray-50">
            {announcements.map(a => (
              <div key={a.id} className="px-5 py-3">
                <div className="flex items-start gap-2">
                  {a.is_pinned && <span className="text-sm flex-shrink-0">📌</span>}
                  {a.priority === 2 && <span className="text-sm flex-shrink-0">🔴</span>}
                  <div>
                    <p className="text-sm font-medium text-gray-800">{a.title}</p>
                    {a.body && <p className="text-xs text-gray-500 mt-0.5 line-clamp-1">{a.body}</p>}
                    <p className="text-xs text-gray-400 mt-0.5">{new Date(a.created_at).toLocaleDateString('en-IN',{day:'numeric',month:'short'})}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

    </div>
  )
}
