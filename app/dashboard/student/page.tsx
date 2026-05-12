'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

const supabase = createClient()

type StudentData = {
  id: string; name: string; student_code: string | null
  batch_id: string | null; batch_name: string | null
  class_level: number | null; stream: string | null
}
type AttSummary   = { present: number; total: number }
type FeeItem      = { id: string; label: string | null; installment_no: number; due_date: string; amount: number; status: string }
type ExamResult   = { exam_name: string; date: string; total_obtained: number; total_max: number }
type Announcement = { id: string; title: string; body: string | null; is_pinned: boolean | null; publish_at: string | null }
type UpcomingExam = { id: string; name: string; date: string; type: string | null }
type TodaySlot    = { id: string; start_time: string; end_time: string; subject: string; faculty_name: string | null; room: string | null }

const DAY_ORDER = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']

function formatTime(t: string) {
  const [h, m] = t.split(':').map(Number)
  const ampm = h >= 12 ? 'PM' : 'AM'
  const hour = h % 12 || 12
  return `${hour}:${String(m).padStart(2,'0')} ${ampm}`
}

function isInProgress(start: string, end: string) {
  const now = new Date()
  const nowMins = now.getHours() * 60 + now.getMinutes()
  const [sh, sm] = start.split(':').map(Number)
  const [eh, em] = end.split(':').map(Number)
  return nowMins >= sh * 60 + sm && nowMins < eh * 60 + em
}

export default function StudentDashboardPage() {
  const { config } = useGlobalConfig()
  const [student,       setStudent]       = useState<StudentData | null>(null)
  const [att,           setAtt]           = useState<AttSummary>({ present: 0, total: 0 })
  const [fees,          setFees]          = useState<FeeItem[]>([])
  const [results,       setResults]       = useState<ExamResult[]>([])
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [upcoming,      setUpcoming]      = useState<UpcomingExam[]>([])
  const [todaySlots,    setTodaySlots]    = useState<TodaySlot[]>([])
  const [loading,       setLoading]       = useState(true)
  const [error,         setError]         = useState<string | null>(null)
  const today = new Date().toISOString().split('T')[0]

  const secondaryColor = config?.secondary_color ?? '#059669'
  const currencySymbol = config?.fee_currency_symbol ?? '\u20B9'
  const instituteName  = config?.name ?? 'Student Portal'

  // Set document title
  useEffect(() => {
    document.title = `${instituteName} — Student Portal`
  }, [instituteName])

  const load = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data: studentData, error: sErr } = await supabase
        .from('students')
        .select('id, name, student_code, batch_id, class_level, stream, batches(name)')
        .eq('auth_user_id', user.id)
        .single()

      if (sErr || !studentData) { setLoading(false); return }

      const s: StudentData = {
        id:           studentData.id,
        name:         studentData.name ?? '\u2014',
        student_code: studentData.student_code,
        batch_id:     studentData.batch_id ?? null,
        batch_name:   (studentData.batches as any)?.name ?? null,
        class_level:  studentData.class_level,
        stream:       studentData.stream,
      }
      setStudent(s)

      const fourteenDays = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
      const todayDayName = DAY_ORDER[new Date().getDay() === 0 ? 6 : new Date().getDay() - 1]

      const [
        { data: attData },
        { data: feeData },
        { data: marksData },
        { data: announcementData },
        { data: upcomingData },
        { data: timetableData },
      ] = await Promise.all([
        supabase.from('attendance')
          .select('status')
          .eq('student_id', s.id)
          .gte('date', new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]),

        supabase.from('fee_installments')
          .select('id, label, installment_no, due_date, amount, status')
          .eq('student_id', s.id)
          .order('installment_no'),

        supabase.from('marks')
          .select('marks_obtained, subject_id, exam_id, exams(name, date), exam_subjects!inner(max_marks)')
          .eq('student_id', s.id)
          .order('exam_id'),

        supabase.from('announcements')
          .select('id, title, body, is_pinned, publish_at')
          .or(`target_role.eq.student,target_role.eq.all,target_role.is.null`)
          .or(`target_batch_id.eq.${
            s.batch_id ?? '00000000-0000-0000-0000-000000000000'
          },target_batch_id.is.null`)
          .lte('publish_at', new Date().toISOString())
          .order('is_pinned', { ascending: false })
          .order('publish_at', { ascending: false })
          .limit(5),

        s.batch_id
          ? supabase.from('exams')
              .select('id, name, date, type')
              .eq('batch_id', s.batch_id)
              .gte('date', today)
              .lte('date', fourteenDays)
              .order('date')
              .limit(3)
          : Promise.resolve({ data: [] }),

        // Today's timetable slots
        s.batch_id
          ? supabase.from('timetables')
              .select('id, start_time, end_time, subject, faculty_name, room')
              .eq('batch_id', s.batch_id)
              .eq('day_of_week', todayDayName)
              .eq('is_active', true)
              .order('start_time')
          : Promise.resolve({ data: [] }),
      ])

      const total   = (attData ?? []).length
      const present = (attData ?? []).filter((a: any) => a.status === 'present').length
      setAtt({ present, total })
      setFees((feeData ?? []) as FeeItem[])

      const examMap = new Map<string, { name: string; date: string; obtained: number; max: number }>()
      for (const m of marksData ?? []) {
        const exam = m.exams as any
        const es   = Array.isArray(m.exam_subjects) ? m.exam_subjects[0] : m.exam_subjects
        if (!exam) continue
        const key = m.exam_id!
        if (!examMap.has(key)) examMap.set(key, { name: exam.name, date: exam.date, obtained: 0, max: 0 })
        const entry = examMap.get(key)!
        entry.obtained += Number(m.marks_obtained)
        entry.max      += Number(es?.max_marks ?? 0)
      }
      setResults([...examMap.values()]
        .map(e => ({ exam_name: e.name, date: e.date, total_obtained: e.obtained, total_max: e.max }))
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 5)
      )

      setAnnouncements(announcementData ?? [])
      setUpcoming((upcomingData ?? []) as UpcomingExam[])
      setTodaySlots((timetableData ?? []) as TodaySlot[])
    } catch (err) {
      setError('Could not load dashboard. Please refresh.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const attPct       = att.total > 0 ? Math.round((att.present / att.total) * 100) : null
  const unpaidFees   = fees.filter(f => f.status !== 'paid' && f.status !== 'waived')
  const overdueFees  = unpaidFees.filter(f => f.due_date < today)
  const nextDue      = [...unpaidFees].sort((a, b) => a.due_date.localeCompare(b.due_date))[0]

  function attColor(pct: number | null) {
    if (pct === null) return 'text-gray-500'
    if (pct >= 75)   return 'text-emerald-600'
    if (pct >= 60)   return 'text-amber-600'
    return 'text-red-600'
  }

  function gradeFor(pct: number) {
    if (pct >= 90) return { l: 'A+', c: 'text-emerald-700 bg-emerald-50' }
    if (pct >= 75) return { l: 'A',  c: 'text-blue-700 bg-blue-50' }
    if (pct >= 60) return { l: 'B',  c: 'text-indigo-700 bg-indigo-50' }
    if (pct >= 45) return { l: 'C',  c: 'text-amber-700 bg-amber-50' }
    if (pct >= 33) return { l: 'D',  c: 'text-orange-700 bg-orange-50' }
    return { l: 'F', c: 'text-red-700 bg-red-50' }
  }

  if (loading) {
    return (
      <div className="space-y-5 animate-pulse p-4">
        <div className="h-28 bg-gray-200 rounded-2xl" />
        <div className="h-12 bg-gray-200 rounded-xl" />
        <div className="grid grid-cols-2 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-24 bg-gray-200 rounded-xl" />)}
        </div>
        <div className="h-48 bg-gray-200 rounded-xl" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-8">
        <span className="text-4xl mb-3">\u26A0\uFE0F</span>
        <p className="text-sm text-red-700">{error}</p>
        <button onClick={() => { setLoading(true); setError(null); load() }}
          className="mt-4 text-xs font-medium px-4 py-2 bg-gray-100 rounded-lg hover:bg-gray-200 transition">
          Try again
        </button>
      </div>
    )
  }

  if (!student) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-8">
        <span className="text-4xl mb-3">\uD83D\uDE15</span>
        <h2 className="text-lg font-semibold text-gray-800">Profile not linked</h2>
        <p className="text-sm text-gray-500 mt-1">Your account isn&#39;t linked to a student profile yet. Contact your admin.</p>
      </div>
    )
  }

  const todayDayName = DAY_ORDER[new Date().getDay() === 0 ? 6 : new Date().getDay() - 1]

  return (
    <div className="space-y-5 max-w-3xl mx-auto">

      {/* Welcome Card */}
      <div
        className="rounded-2xl p-5 text-white"
        style={{ background: `linear-gradient(135deg, ${secondaryColor}, ${secondaryColor}cc)` }}
      >
        <p className="text-white/70 text-sm font-medium">
          {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })} \uD83D\uDC4B
        </p>
        <h1 className="text-2xl font-bold mt-1">{student.name}</h1>
        <div className="flex items-center gap-2 mt-3 flex-wrap">
          {student.batch_name && (
            <span className="bg-white/20 text-white text-xs font-medium px-3 py-1 rounded-full">
              \uD83D\uDCDA {student.batch_name}
            </span>
          )}
          {student.class_level && (
            <span className="bg-white/20 text-white text-xs font-medium px-3 py-1 rounded-full">
              Class {student.class_level}{student.stream ? ` \u00B7 ${student.stream}` : ''}
            </span>
          )}
          {student.student_code && (
            <span className="bg-white/20 text-white text-xs font-medium px-3 py-1 rounded-full">
              ID: {student.student_code}
            </span>
          )}
        </div>
      </div>

      {/* Alert Row */}
      {(overdueFees.length > 0 || (attPct !== null && attPct < 75) || upcoming.length > 0) && (
        <div className="space-y-2">
          {overdueFees.length > 0 && (
            <div className="flex items-center justify-between bg-red-50 border border-red-200 rounded-xl px-4 py-3">
              <div className="flex items-center gap-2.5">
                <span>\uD83D\uDEA8</span>
                <p className="text-sm font-semibold text-red-800">
                  {overdueFees.length} overdue fee{overdueFees.length > 1 ? 's' : ''} — pay immediately
                </p>
              </div>
              <Link href="/dashboard/student/fees"
                className="text-xs font-semibold text-red-700 border border-red-300 px-3 py-1.5 rounded-lg hover:bg-red-100 transition">
                View \u2192
              </Link>
            </div>
          )}
          {attPct !== null && attPct < 75 && (
            <div className="flex items-center justify-between bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
              <div className="flex items-center gap-2.5">
                <span>\u26A0\uFE0F</span>
                <p className="text-sm font-semibold text-amber-800">
                  Attendance {attPct}% — below 75% threshold
                </p>
              </div>
              <Link href="/dashboard/student/attendance"
                className="text-xs font-semibold text-amber-700 border border-amber-300 px-3 py-1.5 rounded-lg hover:bg-amber-100 transition">
                View \u2192
              </Link>
            </div>
          )}
          {upcoming.map(ex => (
            <div key={ex.id} className="flex items-center justify-between bg-blue-50 border border-blue-200 rounded-xl px-4 py-3">
              <div className="flex items-center gap-2.5">
                <span>\uD83D\uDCC5</span>
                <p className="text-sm font-semibold text-blue-800">
                  Upcoming: {ex.name} — {new Date(ex.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                </p>
              </div>
              <Link href="/dashboard/student/exams"
                className="text-xs font-semibold text-blue-700 border border-blue-300 px-3 py-1.5 rounded-lg hover:bg-blue-100 transition">
                Exams \u2192
              </Link>
            </div>
          ))}
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3">
        <Link href="/dashboard/student/attendance"
          className="bg-white border border-gray-200 rounded-xl p-4 hover:shadow-sm transition">
          <p className={`text-3xl font-bold tabular-nums ${attColor(attPct)}`}>
            {attPct !== null ? `${attPct}%` : '\u2014'}
          </p>
          <p className="text-xs text-gray-500 mt-1">Attendance (90 days)</p>
          {attPct !== null && attPct < 75 && (
            <p className="text-xs text-red-600 mt-1 font-medium">\u26A0\uFE0F Needs improvement</p>
          )}
        </Link>

        <Link href="/dashboard/student/fees"
          className="bg-white border border-gray-200 rounded-xl p-4 hover:shadow-sm transition">
          <p className="text-3xl font-bold tabular-nums text-gray-900">
            {unpaidFees.length > 0 ? unpaidFees.length : '\u2705'}
          </p>
          <p className="text-xs text-gray-500 mt-1">Pending installments</p>
          {nextDue && (
            <p className="text-xs text-amber-600 mt-1 font-medium">
              Next: {currencySymbol}{Number(nextDue.amount).toLocaleString('en-IN')} \u00B7 {new Date(nextDue.due_date).toLocaleDateString('en-IN')}
            </p>
          )}
        </Link>
      </div>

      {/* Today's Classes Widget */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100"
          style={{ background: `${secondaryColor}10` }}>
          <div className="flex items-center gap-2">
            <span>\uD83D\uDD57</span>
            <h2 className="text-sm font-semibold text-gray-900">Today&#39;s Classes</h2>
            <span className="text-xs text-gray-500 font-medium">{todayDayName}</span>
          </div>
          <Link href="/dashboard/student/timetable"
            className="text-xs font-medium text-blue-600 hover:underline">
            Full week \u2192
          </Link>
        </div>
        {todaySlots.length === 0 ? (
          <div className="flex flex-col items-center py-8 text-center">
            <span className="text-3xl mb-2">\uD83C\uDF89</span>
            <p className="text-sm font-medium text-gray-600">No classes today</p>
            <p className="text-xs text-gray-400">Enjoy your day!</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {todaySlots.map(slot => {
              const live = isInProgress(slot.start_time, slot.end_time)
              return (
                <div key={slot.id}
                  className={`flex items-center justify-between px-5 py-3 ${
                    live ? 'bg-amber-50' : ''
                  }`}>
                  <div className="flex items-center gap-3">
                    {live && (
                      <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse flex-shrink-0" />
                    )}
                    <div>
                      <p className="text-sm font-semibold text-gray-900">{slot.subject}</p>
                      <p className="text-xs text-gray-400">
                        {slot.faculty_name && `${slot.faculty_name}`}
                        {slot.room && ` \u00B7 \uD83D\uDCCD ${slot.room}`}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-semibold bg-gray-100 text-gray-700 px-2.5 py-1 rounded-full">
                      {formatTime(slot.start_time)}
                    </span>
                    {live && (
                      <p className="text-[10px] text-amber-600 font-semibold mt-0.5">In Progress</p>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Recent Exam Results */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h2 className="text-sm font-semibold text-gray-900">Recent Exam Results</h2>
          <Link href="/dashboard/student/exams" className="text-xs text-blue-600 hover:underline">View all \u2192</Link>
        </div>
        {results.length === 0 ? (
          <div className="flex flex-col items-center py-10 text-center">
            <span className="text-4xl mb-2">\uD83D\uDCDD</span>
            <p className="text-sm text-gray-500">No results published yet</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {results.map((r, i) => {
              const pct   = r.total_max > 0 ? Math.round((r.total_obtained / r.total_max) * 100) : 0
              const grade = gradeFor(pct)
              return (
                <div key={i} className="flex items-center justify-between px-5 py-3">
                  <div>
                    <p className="text-sm font-medium text-gray-900">{r.exam_name}</p>
                    <p className="text-xs text-gray-400">{new Date(r.date).toLocaleDateString('en-IN')}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold text-gray-900 tabular-nums">
                      {r.total_obtained}/{r.total_max}
                    </span>
                    <span className={`text-xs font-bold px-2 py-1 rounded-full ${grade.c}`}>{grade.l}</span>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Announcements */}
      {announcements.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-900">\uD83D\uDCE2 Announcements</h2>
            <Link href="/dashboard/student/announcements" className="text-xs text-blue-600 hover:underline">View all \u2192</Link>
          </div>
          <div className="divide-y divide-gray-50">
            {announcements.map(a => (
              <div key={a.id} className="px-5 py-3">
                <div className="flex items-start gap-2">
                  {a.is_pinned && <span className="text-xs mt-0.5">\uD83D\uDCCC</span>}
                  <div>
                    <p className="text-sm font-medium text-gray-900">{a.title}</p>
                    {a.body && <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{a.body}</p>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick nav — mobile only */}
      <div className="grid grid-cols-3 gap-3 lg:hidden">
        {[
          { href: '/dashboard/student/attendance',      icon: '\uD83D\uDCCB', label: 'Attendance' },
          { href: '/dashboard/student/exams',           icon: '\uD83D\uDCDD', label: 'My Results' },
          { href: '/dashboard/student/fees',            icon: '\uD83D\uDCB0', label: 'My Fees' },
          { href: '/dashboard/student/timetable',       icon: '\uD83D\uDDD3\uFE0F', label: 'Timetable' },
          { href: '/dashboard/student/resources',       icon: '\uD83D\uDCC1', label: 'Resources' },
          { href: '/dashboard/student/change-password', icon: '\uD83D\uDD10', label: 'Password' },
        ].map(item => (
          <Link key={item.href} href={item.href}
            className="flex flex-col items-center gap-2 py-4 bg-white border border-gray-200 rounded-xl hover:shadow-sm transition text-center">
            <span className="text-2xl">{item.icon}</span>
            <span className="text-xs font-medium text-gray-700">{item.label}</span>
          </Link>
        ))}
      </div>

    </div>
  )
}
