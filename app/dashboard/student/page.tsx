// app/dashboard/student/page.tsx
'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type StudentProfile = {
  id: string; name: string | null; student_code: string | null
  batch_id: string | null; class_level: number; stream: string | null
  batch_name?: string
}
type FeeInstallment = { id: string; label: string | null; amount: number; due_date: string; status: string }
type Exam = { id: string; name: string; date: string; max_marks: number | null }
type MarkRow = { exam_name: string; subject_name: string; marks_obtained: number; max_marks: number }
type Announcement = { id: string; title: string; body: string | null; is_pinned: boolean | null; priority: number | null }
type TimetableSlot = { day_of_week: string; start_time: string; end_time: string; subject: string; faculty_name: string | null }

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export default function StudentDashboard() {
  const [profile, setProfile]           = useState<StudentProfile | null>(null)
  const [attendancePct, setAttendancePct] = useState<number | null>(null)
  const [totalClasses, setTotalClasses] = useState(0)
  const [presentCount, setPresentCount] = useState(0)
  const [fees, setFees]                 = useState<FeeInstallment[]>([])
  const [upcomingExams, setUpcomingExams] = useState<Exam[]>([])
  const [recentMarks, setRecentMarks]   = useState<MarkRow[]>([])
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [timetable, setTimetable]       = useState<TimetableSlot[]>([])
  const [loading, setLoading]           = useState(true)
  const [activeTab, setActiveTab]       = useState<'overview' | 'marks' | 'timetable'>('overview')

  useEffect(() => {
    async function loadAll() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // 1. Student profile
      const { data: student } = await supabase
        .from('students')
        .select('id,name,student_code,batch_id,class_level,stream')
        .eq('auth_user_id', user.id)
        .single()
      if (!student) { setLoading(false); return }

      // Batch name
      let batchName = ''
      if (student.batch_id) {
        const { data: b } = await supabase.from('batches').select('name').eq('id', student.batch_id).single()
        batchName = b?.name ?? ''
      }
      setProfile({ ...student, batch_name: batchName })

      // Run remaining queries in parallel
      const today = new Date().toISOString().split('T')[0]

      const [
        { data: attRows },
        { data: feeRows },
        { data: examRows },
        { data: markRows },
        { data: annoRows },
        { data: ttRows },
      ] = await Promise.all([
        // Attendance — all records for this student
        supabase.from('attendance').select('status').eq('student_id', student.id),

        // Fee installments — pending/overdue first
        supabase.from('fee_installments')
          .select('id,label,amount,due_date,status')
          .eq('student_id', student.id)
          .order('due_date', { ascending: true }),

        // Upcoming exams for batch
        student.batch_id
          ? supabase.from('exams').select('id,name,date,max_marks')
              .eq('batch_id', student.batch_id)
              .gte('date', today)
              .order('date', { ascending: true })
              .limit(5)
          : { data: [] },

        // Recent marks (last 10)
        supabase.from('marks')
          .select('marks_obtained, exam_id, subject_id')
          .eq('student_id', student.id)
          .order('created_at', { ascending: false })
          .limit(10),

        // Announcements — global + batch-specific, not expired
        supabase.from('announcements')
          .select('id,title,body,is_pinned,priority')
          .or(`target_batch_id.is.null,target_batch_id.eq.${student.batch_id ?? '00000000-0000-0000-0000-000000000000'}`)
          .or(`expires_at.is.null,expires_at.gt.${today}`)
          .order('is_pinned', { ascending: false })
          .order('priority', { ascending: false })
          .limit(5),

        // Timetable for batch
        student.batch_id
          ? supabase.from('timetables')
              .select('day_of_week,start_time,end_time,subject,faculty_name')
              .eq('batch_id', student.batch_id)
              .eq('is_active', true)
              .order('start_time', { ascending: true })
          : { data: [] },
      ])

      // Attendance calc
      const total = attRows?.length ?? 0
      const present = attRows?.filter(r => r.status === 'present' || r.status === 'late').length ?? 0
      setTotalClasses(total)
      setPresentCount(present)
      setAttendancePct(total > 0 ? Math.round((present / total) * 100) : null)

      setFees(feeRows ?? [])
      setUpcomingExams(examRows ?? [])
      setAnnouncements(annoRows ?? [])

      // Timetable — sort by day order
      const dayOrder: Record<string, number> = { Monday: 0, Tuesday: 1, Wednesday: 2, Thursday: 3, Friday: 4, Saturday: 5, Sunday: 6 }
      const sorted = (ttRows ?? []).slice().sort((a: TimetableSlot, b: TimetableSlot) => {
        const dc = (dayOrder[a.day_of_week] ?? 9) - (dayOrder[b.day_of_week] ?? 9)
        return dc !== 0 ? dc : a.start_time.localeCompare(b.start_time)
      })
      setTimetable(sorted)

      // Marks — resolve exam + subject names
      if (markRows && markRows.length > 0) {
        const examIds = [...new Set(markRows.map((m: any) => m.exam_id))]
        const subjectIds = [...new Set(markRows.map((m: any) => m.subject_id))]
        const [{ data: examData }, { data: subjectData }, { data: esData }] = await Promise.all([
          supabase.from('exams').select('id,name').in('id', examIds),
          supabase.from('subjects').select('id,name').in('id', subjectIds),
          supabase.from('exam_subjects').select('exam_id,subject_id,max_marks').in('exam_id', examIds).in('subject_id', subjectIds),
        ])
        const examMap: Record<string, string> = {}
        const subjectMap: Record<string, string> = {}
        const maxMap: Record<string, number> = {}
        ;(examData ?? []).forEach((e: any) => { examMap[e.id] = e.name })
        ;(subjectData ?? []).forEach((s: any) => { subjectMap[s.id] = s.name })
        ;(esData ?? []).forEach((es: any) => { maxMap[`${es.exam_id}_${es.subject_id}`] = es.max_marks })
        setRecentMarks(markRows.map((m: any) => ({
          exam_name: examMap[m.exam_id] ?? 'Exam',
          subject_name: subjectMap[m.subject_id] ?? 'Subject',
          marks_obtained: m.marks_obtained,
          max_marks: maxMap[`${m.exam_id}_${m.subject_id}`] ?? 100,
        })))
      }

      setLoading(false)
    }
    loadAll()
  }, [])

  // ── Fee summary ──────────────────────────────────────────
  const pendingFees = fees.filter(f => f.status === 'pending' || f.status === 'overdue')
  const paidFees = fees.filter(f => f.status === 'paid')
  const totalPending = pendingFees.reduce((s, f) => s + Number(f.amount), 0)
  const nextDue = pendingFees[0] ?? null

  // ── Attendance color ─────────────────────────────────────
  const attColor = attendancePct === null ? 'text-gray-400'
    : attendancePct >= 75 ? 'text-green-600'
    : attendancePct >= 60 ? 'text-yellow-600'
    : 'text-red-600'

  const attBg = attendancePct === null ? 'bg-gray-50'
    : attendancePct >= 75 ? 'bg-green-50'
    : attendancePct >= 60 ? 'bg-yellow-50'
    : 'bg-red-50'

  if (loading) {
    return (
      <div className="space-y-4 max-w-4xl mx-auto animate-pulse">
        {[1,2,3].map(i => <div key={i} className="h-24 bg-gray-100 rounded-xl" />)}
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="text-center py-20">
        <p className="text-4xl mb-3">🔍</p>
        <p className="text-sm text-gray-500">Student profile not found. Please contact your admin.</p>
      </div>
    )
  }

  const todayDay = new Date().toLocaleDateString('en-US', { weekday: 'long' })
  const todaySlots = timetable.filter(s => s.day_of_week === todayDay)

  return (
    <div className="space-y-6 max-w-4xl mx-auto">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">
            Hello, {profile.name?.split(' ')[0] ?? 'Student'} 👋
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {profile.batch_name && <span>{profile.batch_name} · </span>}
            Class {profile.class_level}
            {profile.stream && <span> · {profile.stream}</span>}
            {profile.student_code && <span className="ml-2 font-mono text-xs bg-gray-100 px-2 py-0.5 rounded">{profile.student_code}</span>}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-fit">
        {(['overview', 'marks', 'timetable'] as const).map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`px-4 py-1.5 text-sm font-medium rounded-lg capitalize transition ${activeTab === tab ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
            {tab}
          </button>
        ))}
      </div>

      {/* ── OVERVIEW TAB ── */}
      {activeTab === 'overview' && (
        <div className="space-y-5">

          {/* KPI cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">

            {/* Attendance */}
            <div className={`${attBg} border border-gray-200 rounded-xl p-4`}>
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">Attendance</p>
              <p className={`text-3xl font-bold tabular-nums ${attColor}`}>
                {attendancePct !== null ? `${attendancePct}%` : '—'}
              </p>
              <p className="text-xs text-gray-400 mt-1">{presentCount}/{totalClasses} classes</p>
              {attendancePct !== null && attendancePct < 75 && (
                <p className="text-xs text-red-500 mt-1 font-medium">⚠ Below 75%</p>
              )}
            </div>

            {/* Fee */}
            <div className="bg-white border border-gray-200 rounded-xl p-4">
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">Fees Due</p>
              <p className={`text-3xl font-bold tabular-nums ${totalPending > 0 ? 'text-orange-600' : 'text-green-600'}`}>
                {totalPending > 0 ? `₹${totalPending.toLocaleString('en-IN')}` : '✓ Clear'}
              </p>
              {nextDue && (
                <p className="text-xs text-gray-400 mt-1">
                  Next: {nextDue.label ?? `Installment`} · {new Date(nextDue.due_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                </p>
              )}
              <p className="text-xs text-gray-400">{paidFees.length}/{fees.length} paid</p>
            </div>

            {/* Upcoming exam */}
            <div className="bg-white border border-gray-200 rounded-xl p-4 col-span-2 sm:col-span-1">
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">Next Exam</p>
              {upcomingExams.length > 0 ? (
                <>
                  <p className="text-sm font-bold text-gray-900 leading-tight">{upcomingExams[0].name}</p>
                  <p className="text-xs text-gray-500 mt-1">
                    {new Date(upcomingExams[0].date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
                  </p>
                  {upcomingExams[0].max_marks && (
                    <p className="text-xs text-gray-400">Max: {upcomingExams[0].max_marks} marks</p>
                  )}
                </>
              ) : (
                <p className="text-sm text-gray-400 mt-1">No upcoming exams</p>
              )}
            </div>
          </div>

          {/* Announcements */}
          {announcements.length > 0 && (
            <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3 bg-gray-50 border-b border-gray-100">
                <p className="text-sm font-semibold text-gray-700">📢 Announcements</p>
              </div>
              <div className="divide-y divide-gray-50">
                {announcements.map(a => (
                  <div key={a.id} className="px-5 py-4">
                    <div className="flex items-start gap-2">
                      {a.is_pinned && <span className="text-xs bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded-full font-medium mt-0.5 flex-shrink-0">📌 Pinned</span>}
                      <div>
                        <p className="text-sm font-semibold text-gray-900">{a.title}</p>
                        {a.body && <p className="text-sm text-gray-500 mt-0.5 leading-relaxed">{a.body}</p>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Today's classes */}
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3 bg-gray-50 border-b border-gray-100">
              <p className="text-sm font-semibold text-gray-700">Today's Classes <span className="text-gray-400 font-normal">({todayDay})</span></p>
            </div>
            {todaySlots.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-2xl mb-1">🎉</p>
                <p className="text-sm text-gray-400">No classes scheduled today</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-50">
                {todaySlots.map((s, i) => (
                  <div key={i} className="flex items-center gap-4 px-5 py-3">
                    <div className="text-xs text-gray-500 font-mono w-24 flex-shrink-0">
                      {s.start_time.slice(0,5)} – {s.end_time.slice(0,5)}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">{s.subject}</p>
                      {s.faculty_name && <p className="text-xs text-gray-400">{s.faculty_name}</p>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Upcoming exams list */}
          {upcomingExams.length > 1 && (
            <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3 bg-gray-50 border-b border-gray-100">
                <p className="text-sm font-semibold text-gray-700">Upcoming Exams</p>
              </div>
              <div className="divide-y divide-gray-50">
                {upcomingExams.map(e => (
                  <div key={e.id} className="flex items-center gap-4 px-5 py-3">
                    <div className="text-center bg-blue-50 rounded-xl px-3 py-2 w-14 flex-shrink-0">
                      <p className="text-sm font-bold text-blue-700 leading-none">{new Date(e.date).getDate()}</p>
                      <p className="text-xs text-blue-500">{new Date(e.date).toLocaleDateString('en-IN', { month: 'short' })}</p>
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-gray-900">{e.name}</p>
                      {e.max_marks && <p className="text-xs text-gray-400">Max: {e.max_marks} marks</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── MARKS TAB ── */}
      {activeTab === 'marks' && (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          {recentMarks.length === 0 ? (
            <div className="text-center py-14">
              <p className="text-3xl mb-2">📊</p>
              <p className="text-sm text-gray-400">No marks recorded yet.</p>
            </div>
          ) : (
            <>
              <div className="px-5 py-3 bg-gray-50 border-b border-gray-100 grid grid-cols-12 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                <span className="col-span-4">Exam</span>
                <span className="col-span-4">Subject</span>
                <span className="col-span-2 text-center">Marks</span>
                <span className="col-span-2 text-center">%</span>
              </div>
              <div className="divide-y divide-gray-50">
                {recentMarks.map((m, i) => {
                  const pct = Math.round((m.marks_obtained / m.max_marks) * 100)
                  return (
                    <div key={i} className="grid grid-cols-12 items-center px-5 py-3">
                      <p className="col-span-4 text-sm font-medium text-gray-900 truncate pr-2">{m.exam_name}</p>
                      <p className="col-span-4 text-sm text-gray-600 truncate pr-2">{m.subject_name}</p>
                      <p className="col-span-2 text-sm tabular-nums text-center">{m.marks_obtained}/{m.max_marks}</p>
                      <span className={`col-span-2 text-xs font-semibold tabular-nums text-center px-2 py-0.5 rounded-full ${pct >= 75 ? 'bg-green-100 text-green-700' : pct >= 50 ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-600'}`}>
                        {pct}%
                      </span>
                    </div>
                  )
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* ── TIMETABLE TAB ── */}
      {activeTab === 'timetable' && (
        <div className="space-y-4">
          {timetable.length === 0 ? (
            <div className="text-center py-14 bg-white border border-gray-200 rounded-xl">
              <p className="text-3xl mb-2">🗓</p>
              <p className="text-sm text-gray-400">No timetable available yet.</p>
            </div>
          ) : (
            DAYS.filter(day => timetable.some(s => s.day_of_week === day)).map(day => (
              <div key={day} className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                <div className="px-5 py-3 bg-gray-50 border-b border-gray-100">
                  <p className="text-sm font-semibold text-gray-700">
                    {day}
                    {day === todayDay && <span className="ml-2 text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">Today</span>}
                  </p>
                </div>
                <div className="divide-y divide-gray-50">
                  {timetable.filter(s => s.day_of_week === day).map((s, i) => (
                    <div key={i} className="flex items-center gap-4 px-5 py-3">
                      <div className="text-xs text-gray-500 font-mono w-24 flex-shrink-0">
                        {s.start_time.slice(0,5)} – {s.end_time.slice(0,5)}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900">{s.subject}</p>
                        {s.faculty_name && <p className="text-xs text-gray-400">{s.faculty_name}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}