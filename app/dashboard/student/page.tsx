// app/dashboard/student/page.tsx
'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type DashData = {
  name: string
  batch_name: string | null
  attendance_percent: number
  total_classes: number
  present_classes: number
  pending_fees: number
  pending_fee_amount: number
  upcoming_exams: { id: string; name: string; date: string }[]
  recent_results: { exam_name: string; obtained: number; max: number; date: string | null }[]
  announcements: { id: string; title: string; body: string | null; created_at: string; is_pinned: boolean }[]
}

export default function StudentDashboardPage() {
  const [data, setData] = useState<DashData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // Get student row (has batch_id directly)
      const { data: student } = await supabase
        .from('students')
        .select('id, name, batch_id, batches(name)')
        .eq('auth_user_id', user.id)
        .single()

      if (!student) { setLoading(false); return }

      const studentId = student.id
      const batchId   = student.batch_id ?? null
      const batchName = (student as any).batches?.name ?? null
      const now       = new Date().toISOString().split('T')[0]

      const [
        { data: attRecords },
        { data: feeData, count: feePendingCount },
        { data: upcomingExams },
        { data: recentMarks },
        { data: announcements },
      ] = await Promise.all([
        // Attendance — all records for this student
        supabase
          .from('attendance')
          .select('status')
          .eq('student_id', studentId),

        // Unpaid fees
        supabase
          .from('fee_installments')
          .select('amount', { count: 'exact' })
          .eq('student_id', studentId)
          .eq('status', 'UNPAID'),

        // Upcoming exams for student's batch
        batchId
          ? supabase
              .from('exams')
              .select('id, name, date')
              .eq('batch_id', batchId)
              .gte('date', now)
              .order('date')
              .limit(3)
          : Promise.resolve({ data: [] }),

        // Recent marks with exam + subject context
        supabase
          .from('marks')
          .select(`
            marks_obtained,
            exam_subjects (
              max_marks,
              exams ( id, name, date )
            )
          `)
          .eq('student_id', studentId)
          .order('created_at', { ascending: false })
          .limit(5),

        // Announcements for students
        supabase
          .from('announcements')
          .select('id, title, body, created_at, is_pinned')
          .or('target_role.eq.student,target_role.eq.all,target_role.is.null')
          .order('is_pinned', { ascending: false })
          .order('created_at', { ascending: false })
          .limit(4),
      ])

      // Attendance stats
      const totalClasses   = attRecords?.length ?? 0
      const presentClasses = attRecords?.filter(r => r.status === 'present').length ?? 0
      const attendancePct  = totalClasses > 0
        ? Math.round((presentClasses / totalClasses) * 100) : 0

      // Fee totals
      const pendingFeeAmount = (feeData ?? [])
        .reduce((sum: number, f: any) => sum + (Number(f.amount) || 0), 0)

      // Recent results — group marks by exam
      const examMap: Record<string, { exam_name: string; obtained: number; max: number; date: string | null }> = {}
      for (const row of (recentMarks ?? []) as any[]) {
        const es   = row.exam_subjects
        const exam = es?.exams
        if (!exam) continue
        if (!examMap[exam.id]) {
          examMap[exam.id] = { exam_name: exam.name, obtained: 0, max: 0, date: exam.date ?? null }
        }
        examMap[exam.id].obtained += row.marks_obtained ?? 0
        examMap[exam.id].max      += es.max_marks ?? 0
      }
      const recentResults = Object.values(examMap).slice(0, 4)

      setData({
        name:               student.name,
        batch_name:         batchName,
        attendance_percent: attendancePct,
        total_classes:      totalClasses,
        present_classes:    presentClasses,
        pending_fees:       feePendingCount ?? 0,
        pending_fee_amount: pendingFeeAmount,
        upcoming_exams:     (upcomingExams ?? []) as any,
        recent_results:     recentResults,
        announcements:      (announcements ?? []) as any,
      })
      setLoading(false)
    }
    load()
  }, [])

  if (loading) {
    return (
      <div className="space-y-5 animate-pulse max-w-4xl mx-auto">
        <div className="h-10 bg-gray-200 rounded w-56" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-24 bg-gray-100 rounded-xl" />)}
        </div>
        <div className="grid lg:grid-cols-2 gap-5">
          <div className="h-48 bg-gray-100 rounded-xl" />
          <div className="h-48 bg-gray-100 rounded-xl" />
        </div>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="max-w-4xl mx-auto py-20 text-center">
        <p className="text-4xl mb-4">🔍</p>
        <p className="text-gray-600 font-medium">Student profile not found.</p>
        <p className="text-sm text-gray-400 mt-1">Contact your admin to set up your account.</p>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">

      {/* Welcome */}
      <div>
        <h1 className="text-xl font-bold text-gray-900">
          Hello, {data.name.split(' ')[0]} 👋
        </h1>
        <p className="text-sm text-gray-500 mt-0.5">
          {data.batch_name ?? 'No batch assigned'}
          &nbsp;·&nbsp;
          {new Date().toLocaleDateString('en-IN', {
            weekday: 'long', day: 'numeric', month: 'long',
          })}
        </p>
      </div>

      {/* ── Stat cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">

        {/* Attendance */}
        <Link href="/dashboard/student/attendance"
              className="bg-white border border-gray-200 rounded-xl p-4
                         hover:shadow-sm hover:-translate-y-0.5 transition block">
          <p className={`text-2xl font-bold tabular-nums ${
            data.attendance_percent >= 75 ? 'text-green-600' :
            data.attendance_percent >= 60 ? 'text-amber-600' : 'text-red-600'
          }`}>{data.attendance_percent}%</p>
          <p className="text-xs text-gray-500 mt-1">Attendance</p>
          <p className="text-xs text-gray-400 mt-0.5">
            {data.present_classes}/{data.total_classes} classes
          </p>
          <div className="w-full bg-gray-100 rounded-full h-1 mt-2">
            <div className={`h-1 rounded-full transition-all ${
              data.attendance_percent >= 75 ? 'bg-green-500' :
              data.attendance_percent >= 60 ? 'bg-amber-500' : 'bg-red-500'
            }`} style={{ width: `${data.attendance_percent}%` }} />
          </div>
        </Link>

        {/* Fees */}
        <Link href="/dashboard/student/fees"
              className={`border rounded-xl p-4 hover:shadow-sm hover:-translate-y-0.5
                          transition block ${
                            data.pending_fees > 0
                              ? 'bg-amber-50 border-amber-200'
                              : 'bg-white border-gray-200'
                          }`}>
          <p className={`text-2xl font-bold tabular-nums ${
            data.pending_fees > 0 ? 'text-amber-700' : 'text-gray-900'
          }`}>
            {data.pending_fees > 0
              ? `₹${data.pending_fee_amount.toLocaleString('en-IN')}`
              : '✓'}
          </p>
          <p className="text-xs text-gray-500 mt-1">Fees Due</p>
          <p className="text-xs text-gray-400 mt-0.5">
            {data.pending_fees > 0
              ? `${data.pending_fees} installment${data.pending_fees !== 1 ? 's' : ''} pending`
              : 'All clear'}
          </p>
        </Link>

        {/* Upcoming exams */}
        <Link href="/dashboard/student/exams"
              className="bg-white border border-gray-200 rounded-xl p-4
                         hover:shadow-sm hover:-translate-y-0.5 transition block">
          <p className="text-2xl font-bold text-gray-900 tabular-nums">
            {data.upcoming_exams.length}
          </p>
          <p className="text-xs text-gray-500 mt-1">Upcoming Exams</p>
          <p className="text-xs text-gray-400 mt-0.5">
            {data.upcoming_exams[0]
              ? `Next: ${new Date(data.upcoming_exams[0].date).toLocaleDateString('en-IN', {
                  day: 'numeric', month: 'short',
                })}`
              : 'None scheduled'}
          </p>
        </Link>

        {/* Last result */}
        <Link href="/dashboard/student/exams"
              className="bg-white border border-gray-200 rounded-xl p-4
                         hover:shadow-sm hover:-translate-y-0.5 transition block">
          <p className="text-2xl font-bold text-gray-900 tabular-nums">
            {data.recent_results[0] && data.recent_results[0].max > 0
              ? `${Math.round((data.recent_results[0].obtained / data.recent_results[0].max) * 100)}%`
              : '—'}
          </p>
          <p className="text-xs text-gray-500 mt-1">Last Result</p>
          <p className="text-xs text-gray-400 mt-0.5 truncate">
            {data.recent_results[0]?.exam_name ?? 'No results yet'}
          </p>
        </Link>
      </div>

      {/* ── Bottom grid ── */}
      <div className="grid lg:grid-cols-2 gap-5">

        {/* Upcoming exams list */}
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-900">Upcoming Exams</h2>
            <Link href="/dashboard/student/exams"
                  className="text-xs text-blue-600 hover:underline">View all →</Link>
          </div>
          {data.upcoming_exams.length === 0 ? (
            <p className="px-5 py-10 text-sm text-gray-400 text-center">No upcoming exams</p>
          ) : (
            <div className="divide-y divide-gray-50">
              {data.upcoming_exams.map(e => (
                <div key={e.id} className="flex items-center justify-between px-5 py-3">
                  <p className="text-sm font-medium text-gray-900">{e.name}</p>
                  <span className="text-xs font-medium text-red-600 bg-red-50
                                   px-2 py-1 rounded-full tabular-nums flex-shrink-0 ml-2">
                    {new Date(e.date).toLocaleDateString('en-IN', {
                      day: 'numeric', month: 'short',
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent results */}
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-900">Recent Results</h2>
            <Link href="/dashboard/student/exams"
                  className="text-xs text-blue-600 hover:underline">View all →</Link>
          </div>
          {data.recent_results.length === 0 ? (
            <p className="px-5 py-10 text-sm text-gray-400 text-center">No results yet</p>
          ) : (
            <div className="divide-y divide-gray-50">
              {data.recent_results.map((r, i) => {
                const pct = r.max > 0 ? Math.round((r.obtained / r.max) * 100) : 0
                return (
                  <div key={i} className="flex items-center justify-between px-5 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {r.exam_name}
                      </p>
                      {r.date && (
                        <p className="text-xs text-gray-400">
                          {new Date(r.date).toLocaleDateString('en-IN', {
                            day: 'numeric', month: 'short',
                          })}
                        </p>
                      )}
                    </div>
                    <div className="text-right flex-shrink-0 ml-3">
                      <p className="text-sm font-bold tabular-nums text-gray-900">
                        {r.obtained}/{r.max}
                      </p>
                      <p className={`text-xs font-medium tabular-nums ${
                        pct >= 75 ? 'text-green-600' :
                        pct >= 50 ? 'text-amber-600' : 'text-red-600'
                      }`}>{pct}%</p>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* Announcements */}
      {data.announcements.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-900">📢 Notices</h2>
            <Link href="/dashboard/student/announcements"
                  className="text-xs text-blue-600 hover:underline">View all →</Link>
          </div>
          <div className="divide-y divide-gray-50">
            {data.announcements.map(a => (
              <div key={a.id} className="px-5 py-4">
                <div className="flex items-center gap-1.5">
                  {a.is_pinned && <span className="text-xs">📌</span>}
                  <p className="text-sm font-semibold text-gray-900">{a.title}</p>
                </div>
                {a.body && (
                  <p className="text-sm text-gray-500 mt-1 leading-relaxed line-clamp-2">
                    {a.body}
                  </p>
                )}
                <p className="text-xs text-gray-400 mt-1.5">
                  {new Date(a.created_at).toLocaleDateString('en-IN', {
                    day: 'numeric', month: 'short', year: 'numeric',
                  })}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

    </div>
  )
}