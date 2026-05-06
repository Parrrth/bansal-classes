'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type StudentData = {
  id: string; name: string; student_code: string | null
  batch_name: string | null; class_level: number | null; stream: string | null
}
type AttSummary = { present: number; total: number }
type FeeItem = { id: string; label: string | null; installment_no: number; due_date: string; amount: number; status: string }
type ExamResult = { exam_name: string; date: string; total_obtained: number; total_max: number }
type Announcement = { id: string; title: string; body: string | null; is_pinned: boolean | null; publish_at: string | null }

export default function StudentDashboardPage() {
  const [student, setStudent] = useState<StudentData | null>(null)
  const [att, setAtt] = useState<AttSummary>({ present: 0, total: 0 })
  const [fees, setFees] = useState<FeeItem[]>([])
  const [results, setResults] = useState<ExamResult[]>([])
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [loading, setLoading] = useState(true)
  const today = new Date().toISOString().split('T')[0]

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    // Get student record
    const { data: studentData } = await supabase
      .from('students')
      .select('id, name, student_code, class_level, stream, batches(name)')
      .eq('auth_user_id', user.id)
      .single()

    if (!studentData) { setLoading(false); return }

    const s: StudentData = {
      id: studentData.id,
      name: studentData.name ?? '—',
      student_code: studentData.student_code,
      batch_name: (studentData.batches as any)?.name ?? null,
      class_level: studentData.class_level,
      stream: studentData.stream,
    }
    setStudent(s)

    const [
      { data: attData },
      { data: feeData },
      { data: marksData },
      { data: announcementData },
    ] = await Promise.all([
      // Attendance last 90 days
      supabase.from('attendance')
        .select('status')
        .eq('student_id', s.id)
        .gte('date', new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]),

      // Fee installments
      supabase.from('fee_installments')
        .select('id, label, installment_no, due_date, amount, status')
        .eq('student_id', s.id)
        .order('installment_no'),

      // Marks with exam info
      supabase.from('marks')
        .select('marks_obtained, subject_id, exam_id, exams(name, date), exam_subjects!inner(max_marks)')
        .eq('student_id', s.id)
        .order('exam_id'),

      // Announcements
      supabase.from('announcements')
        .select('id, title, body, is_pinned, publish_at')
        .or(`target_role.eq.student,target_role.eq.all,target_role.is.null`)
        .or(`target_batch_id.eq.${s.id},target_batch_id.is.null`)
        .lte('publish_at', new Date().toISOString())
        .order('is_pinned', { ascending: false })
        .order('publish_at', { ascending: false })
        .limit(5),
    ])

    // Attendance
    const total = (attData ?? []).length
    const present = (attData ?? []).filter(a => a.status === 'present').length
    setAtt({ present, total })

    // Fees
    setFees((feeData ?? []) as FeeItem[])

    // Group marks by exam
    const examMap = new Map<string, { name: string; date: string; obtained: number; max: number }>()
    for (const m of marksData ?? []) {
      const exam = m.exams as any
      const es = Array.isArray(m.exam_subjects) ? m.exam_subjects[0] : m.exam_subjects
      if (!exam) continue
      const key = m.exam_id!
      if (!examMap.has(key)) examMap.set(key, { name: exam.name, date: exam.date, obtained: 0, max: 0 })
      const entry = examMap.get(key)!
      entry.obtained += Number(m.marks_obtained)
      entry.max += Number(es?.max_marks ?? 0)
    }
    setResults([...examMap.values()].map(e => ({
      exam_name: e.name, date: e.date,
      total_obtained: e.obtained, total_max: e.max,
    })).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5))

    setAnnouncements(announcementData ?? [])
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const attPct = att.total > 0 ? Math.round((att.present / att.total) * 100) : null
  const unpaidFees = fees.filter(f => f.status !== 'paid')
  const overdueFees = unpaidFees.filter(f => f.due_date < today)
  const nextDue = unpaidFees.sort((a, b) => a.due_date.localeCompare(b.due_date))[0]

  function attColor(pct: number | null) {
    if (pct === null) return 'text-gray-500'
    if (pct >= 75) return 'text-emerald-600'
    if (pct >= 60) return 'text-amber-600'
    return 'text-red-600'
  }

  function feeStatusColor(status: string, due: string) {
    if (status === 'paid') return 'bg-emerald-50 text-emerald-700 border-emerald-200'
    if (due < today) return 'bg-red-50 text-red-700 border-red-200'
    return 'bg-amber-50 text-amber-700 border-amber-200'
  }

  if (loading) {
    return (
      <div className="space-y-5 animate-pulse p-4">
        <div className="h-24 bg-gray-200 rounded-2xl" />
        <div className="grid grid-cols-2 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-24 bg-gray-200 rounded-xl" />)}
        </div>
      </div>
    )
  }

  if (!student) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-8">
        <p className="text-2xl mb-3">😕</p>
        <h2 className="text-lg font-semibold text-gray-800">Profile not linked</h2>
        <p className="text-sm text-gray-500 mt-1">Your account isn't linked to a student profile yet. Contact your admin.</p>
      </div>
    )
  }

  return (
    <div className="space-y-5 max-w-3xl mx-auto pb-8">

      {/* Welcome Card */}
      <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-2xl p-5 text-white">
        <p className="text-blue-200 text-sm font-medium">Welcome back 👋</p>
        <h1 className="text-2xl font-bold mt-1">{student.name}</h1>
        <div className="flex items-center gap-3 mt-3 flex-wrap">
          {student.batch_name && (
            <span className="bg-white/20 text-white text-xs font-medium px-3 py-1 rounded-full">
              📚 {student.batch_name}
            </span>
          )}
          {student.class_level && (
            <span className="bg-white/20 text-white text-xs font-medium px-3 py-1 rounded-full">
              Class {student.class_level}{student.stream ? ` · ${student.stream}` : ''}
            </span>
          )}
          {student.student_code && (
            <span className="bg-white/20 text-white text-xs font-medium px-3 py-1 rounded-full">
              ID: {student.student_code}
            </span>
          )}
        </div>
      </div>

      {/* Overdue fee alert */}
      {overdueFees.length > 0 && (
        <div className="flex items-center justify-between bg-red-50 border border-red-200 rounded-xl px-5 py-3">
          <div className="flex items-center gap-3">
            <span>🚨</span>
            <p className="text-sm font-semibold text-red-800">
              {overdueFees.length} overdue fee{overdueFees.length > 1 ? 's' : ''} — please pay immediately
            </p>
          </div>
          <Link href="/dashboard/student/fees"
            className="text-xs font-semibold text-red-700 border border-red-300 px-3 py-1.5 rounded-lg hover:bg-red-100 transition">
            View →
          </Link>
        </div>
      )}

      {/* Quick Stats */}
      <div className="grid grid-cols-2 gap-3">
        <Link href="/dashboard/student/attendance"
          className="bg-white border border-gray-200 rounded-xl p-4 hover:shadow-sm transition">
          <p className={`text-3xl font-bold tabular-nums ${attColor(attPct)}`}>
            {attPct !== null ? `${attPct}%` : '—'}
          </p>
          <p className="text-xs text-gray-500 mt-1">Attendance (last 90 days)</p>
          {attPct !== null && attPct < 75 && (
            <p className="text-xs text-red-600 mt-1 font-medium">⚠️ Below 75% — needs improvement</p>
          )}
        </Link>

        <Link href="/dashboard/student/fees"
          className="bg-white border border-gray-200 rounded-xl p-4 hover:shadow-sm transition">
          <p className="text-3xl font-bold tabular-nums text-gray-900">
            {unpaidFees.length > 0 ? `${unpaidFees.length}` : '✅'}
          </p>
          <p className="text-xs text-gray-500 mt-1">Pending installments</p>
          {nextDue && (
            <p className="text-xs text-amber-600 mt-1 font-medium">
              Next: ₹{Number(nextDue.amount).toLocaleString('en-IN')} · {new Date(nextDue.due_date).toLocaleDateString('en-IN')}
            </p>
          )}
        </Link>
      </div>

      {/* Recent Results */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h2 className="text-sm font-semibold text-gray-900">Recent Exam Results</h2>
          <Link href="/dashboard/student/exams" className="text-xs text-blue-600 hover:underline">View all →</Link>
        </div>
        {results.length === 0 ? (
          <p className="px-5 py-8 text-sm text-gray-400 text-center">No results yet</p>
        ) : (
          <div className="divide-y divide-gray-50">
            {results.map((r, i) => {
              const pct = r.total_max > 0 ? Math.round((r.total_obtained / r.total_max) * 100) : 0
              const grade = pct >= 90 ? { l: 'A+', c: 'text-emerald-700 bg-emerald-50' }
                : pct >= 75 ? { l: 'A', c: 'text-blue-700 bg-blue-50' }
                : pct >= 60 ? { l: 'B', c: 'text-indigo-700 bg-indigo-50' }
                : pct >= 45 ? { l: 'C', c: 'text-amber-700 bg-amber-50' }
                : pct >= 33 ? { l: 'D', c: 'text-orange-700 bg-orange-50' }
                : { l: 'F', c: 'text-red-700 bg-red-50' }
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
            <h2 className="text-sm font-semibold text-gray-900">📢 Announcements</h2>
            <Link href="/dashboard/student/announcements" className="text-xs text-blue-600 hover:underline">View all →</Link>
          </div>
          <div className="divide-y divide-gray-50">
            {announcements.map(a => (
              <div key={a.id} className="px-5 py-3">
                <div className="flex items-start gap-2">
                  {a.is_pinned && <span className="text-xs mt-0.5">📌</span>}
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

      {/* Quick nav */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { href: '/dashboard/student/attendance', icon: '📋', label: 'Attendance' },
          { href: '/dashboard/student/exams',      icon: '📝', label: 'My Results' },
          { href: '/dashboard/student/fees',       icon: '💰', label: 'My Fees' },
          { href: '/dashboard/student/timetable',  icon: '🗓️', label: 'Timetable' },
          { href: '/dashboard/student/resources',  icon: '📁', label: 'Resources' },
          { href: '/dashboard/student/change-password', icon: '🔐', label: 'Password' },
        ].map(item => (
          <Link key={item.href} href={item.href}
            className="flex flex-col items-center gap-2 py-4 bg-white border border-gray-200 rounded-xl hover:shadow-sm hover:-translate-y-0.5 transition text-center">
            <span className="text-2xl">{item.icon}</span>
            <span className="text-xs font-medium text-gray-700">{item.label}</span>
          </Link>
        ))}
      </div>
    </div>
  )
}