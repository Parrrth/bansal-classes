'use client'
// app/dashboard/student/page.tsx
// Rich student dashboard: live stat cards with empty states per feature flag.

import { useEffect, useState } from 'react'
import { useStudentContext } from '@/context/StudentContext'
import { useGlobalConfig } from '@/context/GlobalConfigContext'
import Link from 'next/link'
import {
  CalendarCheck2, ClipboardList, IndianRupee, Clock, BookOpen,
  Megaphone, TrendingUp, AlertCircle, ChevronRight, Inbox,
  CheckCircle2, XCircle, GraduationCap, FileText,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

// NOTE: createClient() is intentionally NOT called at module scope.
// It must only run in the browser (inside useEffect → load()).
// Calling it at module scope causes Next.js server pre-render to crash
// because createBrowserClient() accesses browser-only APIs.

type LiveStats = {
  attendancePct: number | null
  totalClasses: number
  presentClasses: number
  upcomingExams: { id: string; name: string; date: string }[]
  feeDue: number
  feeDueDate: string | null
  latestAnnouncement: { id: string; title: string; created_at: string } | null
  unreadAnnouncements: number
  resourceCount: number
}

function EmptyState({
  icon: Icon, title, sub, href, cta,
}: {
  icon: React.ElementType; title: string; sub: string; href?: string; cta?: string
}) {
  return (
    <div className="flex flex-col items-center justify-center py-10 px-4 text-center gap-3">
      <div className="h-12 w-12 rounded-2xl bg-gray-100 flex items-center justify-center">
        <Icon size={22} className="text-gray-400" strokeWidth={1.5} />
      </div>
      <div>
        <p className="text-sm font-semibold text-gray-700">{title}</p>
        <p className="text-xs text-gray-400 mt-0.5 max-w-xs">{sub}</p>
      </div>
      {href && cta && (
        <Link href={href}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-white px-4 py-2 rounded-lg"
          style={{ background: 'var(--primary,#059669)' }}
        >
          {cta} <ChevronRight size={13} />
        </Link>
      )}
    </div>
  )
}

export default function StudentDashboardHome() {
  const { student, loaded } = useStudentContext()
  const { config, featureFlags } = useGlobalConfig()
  const accent = config?.secondary_color ?? '#059669'
  const [stats, setStats] = useState<LiveStats | null>(null)
  const [loading, setLoading] = useState(true)
  const todayISO = new Date().toISOString().split('T')[0]

  useEffect(() => {
    if (!loaded) return
    if (!student?.id) { setLoading(false); return }
    async function load() {
      // createClient() called here — runs only in browser, inside useEffect.
      const supabase = createClient()
      const sid = student!.id
      const [
        { data: attRows },
        { data: examRows },
        { data: feeRows },
        { data: annoRows },
        { count: resourceCount },
      ] = await Promise.all([
        supabase.from('attendance').select('status').eq('student_id', sid),
        supabase.from('exams').select('id,name,date')
          .gte('date', todayISO).order('date', { ascending: true }).limit(3),
        supabase.from('fee_installments').select('amount,due_date')
          .eq('student_id', sid).eq('status', 'pending').order('due_date', { ascending: true }).limit(1),
        supabase.from('announcements').select('id,title,created_at')
          .order('created_at', { ascending: false }).limit(1),
        supabase.from('resources').select('*', { count: 'exact', head: true }),
      ])

      const present = (attRows ?? []).filter((r: any) => r.status === 'present').length
      const total = attRows?.length ?? 0
      const attendancePct = total > 0 ? Math.round((present / total) * 100) : null

      let unread = 0
      if (annoRows && annoRows.length > 0) {
        const annoIds = annoRows.map((a: any) => a.id)
        const { data: reads } = await supabase
          .from('announcement_reads')
          .select('announcement_id')
          .eq('student_id', sid)
          .in('announcement_id', annoIds)
        unread = annoIds.length - (reads?.length ?? 0)
      }

      const feeTotal = (feeRows ?? []).reduce((s: number, f: any) => s + Number(f.amount), 0)
      const feeDueDate = feeRows?.[0]?.due_date ?? null

      setStats({
        attendancePct,
        totalClasses: total,
        presentClasses: present,
        upcomingExams: (examRows ?? []) as any,
        feeDue: feeTotal,
        feeDueDate,
        latestAnnouncement: annoRows?.[0] ?? null,
        unreadAnnouncements: unread,
        resourceCount: resourceCount ?? 0,
      })
      setLoading(false)
    }
    load()
  }, [loaded, student?.id])

  // Wait for context to finish loading
  if (!loaded) {
    return (
      <div className="flex items-center justify-center h-48">
        <div className="w-6 h-6 border-2 border-gray-300 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  // Context loaded but no student record found
  if (!student) {
    return (
      <div className="flex flex-col items-center justify-center h-48 gap-2 text-center">
        <p className="text-sm font-medium text-red-600">Student profile not found.</p>
        <p className="text-xs text-gray-500">Please contact your administrator.</p>
      </div>
    )
  }

  // FIX: Guard stats against null before computing derived values.
  // When loaded=true and student exists but stats hasn't resolved yet,
  // stats=null. The previous stats! non-null assertion caused a render crash.
  const attColor =
    !stats || stats.attendancePct === null ? 'text-gray-400'
    : stats.attendancePct >= 75 ? 'text-emerald-600'
    : stats.attendancePct >= 60 ? 'text-amber-600'
    : 'text-red-600'

  const feeUrgent = stats?.feeDueDate
    ? (new Date(stats.feeDueDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24) < 10
    : false

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      {/* Welcome banner */}
      <div
        className="rounded-2xl px-6 py-5 text-white flex items-center justify-between"
        style={{ background: `linear-gradient(135deg, ${accent}, ${accent}cc)` }}
      >
        <div>
          <p className="text-sm opacity-80">Welcome back,</p>
          <h1 className="text-2xl font-bold mt-0.5">{student.name}</h1>
          {student.batch_name && (
            <p className="text-sm opacity-70 mt-1 flex items-center gap-1">
              <GraduationCap size={13} /> {student.batch_name}
            </p>
          )}
        </div>
        <div className="h-14 w-14 rounded-2xl bg-white/20 flex items-center justify-center text-2xl font-bold">
          {student.name?.charAt(0).toUpperCase()}
        </div>
      </div>

      {/* Stat cards grid */}
      {!loading && stats && (
        <div className="grid grid-cols-2 gap-3">
          {/* Attendance */}
          {featureFlags.attendance && (
            <Link href="/dashboard/student/attendance"
              className="bg-white border border-gray-100 rounded-2xl p-4 hover:shadow-sm transition flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div className="h-9 w-9 rounded-xl bg-blue-50 flex items-center justify-center">
                  <CalendarCheck2 size={18} className="text-blue-600" />
                </div>
                <ChevronRight size={14} className="text-gray-300" />
              </div>
              {stats.attendancePct === null ? (
                <EmptyState icon={CalendarCheck2} title="No attendance yet"
                  sub="Classes recorded here once you attend." />
              ) : (
                <>
                  <div>
                    <p className={`text-2xl font-bold tabular-nums ${attColor}`}>
                      {stats.attendancePct}%
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5">Attendance</p>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-1.5 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        stats.attendancePct >= 75 ? 'bg-emerald-500'
                        : stats.attendancePct >= 60 ? 'bg-amber-400' : 'bg-red-500'
                      }`}
                      style={{ width: `${stats.attendancePct}%` }}
                    />
                  </div>
                  <p className="text-xs text-gray-400">
                    {stats.presentClasses}/{stats.totalClasses} classes
                  </p>
                </>
              )}
            </Link>
          )}

          {/* Fee Status */}
          {featureFlags.fees && (
            <Link href="/dashboard/student/fees"
              className={`bg-white border rounded-2xl p-4 hover:shadow-sm transition flex flex-col gap-3 ${
                stats.feeDue > 0 ? 'border-red-200' : 'border-gray-100'
              }`}>
              <div className="flex items-center justify-between">
                <div className={`h-9 w-9 rounded-xl flex items-center justify-center ${
                  stats.feeDue > 0 ? 'bg-red-50' : 'bg-emerald-50'
                }`}>
                  <IndianRupee size={18} className={stats.feeDue > 0 ? 'text-red-600' : 'text-emerald-600'} />
                </div>
                {stats.feeDue > 0 && feeUrgent && (
                  <span className="text-[10px] font-semibold text-red-600 bg-red-50 px-2 py-0.5 rounded-full">
                    Due soon
                  </span>
                )}
                {stats.feeDue === 0 && <CheckCircle2 size={14} className="text-emerald-500" />}
              </div>
              {stats.feeDue === 0 ? (
                <>
                  <p className="text-2xl font-bold text-emerald-600">Paid</p>
                  <p className="text-xs text-gray-400">No pending dues</p>
                </>
              ) : (
                <>
                  <p className="text-2xl font-bold text-red-600 tabular-nums">
                    ₹{stats.feeDue.toLocaleString('en-IN')}
                  </p>
                  <p className="text-xs text-gray-500">Fee due</p>
                  {stats.feeDueDate && (
                    <p className="text-xs text-red-500">
                      By {new Date(stats.feeDueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                    </p>
                  )}
                </>
              )}
            </Link>
          )}
        </div>
      )}

      {/* Upcoming Exams */}
      {featureFlags.exams && (
        <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-50">
            <div className="flex items-center gap-2">
              <ClipboardList size={15} className="text-indigo-600" />
              <h2 className="text-sm font-semibold text-gray-900">Upcoming Exams</h2>
            </div>
            <Link href="/dashboard/student/exams" className="text-xs text-indigo-600 hover:underline">
              All results →
            </Link>
          </div>
          {loading ? (
            <div className="px-5 py-4 space-y-2">
              {[1,2].map(i => <div key={i} className="h-10 bg-gray-100 rounded-lg animate-pulse" />)}
            </div>
          ) : stats?.upcomingExams?.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No upcoming exams"
              sub="Your next exam will appear here once scheduled by your institute."
            />
          ) : (
            <div className="divide-y divide-gray-50">
              {stats?.upcomingExams?.map(e => (
                <div key={e.id} className="flex items-center justify-between px-5 py-3">
                  <p className="text-sm font-medium text-gray-900">{e.name}</p>
                  <span className="text-xs font-medium text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-full">
                    {new Date(e.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Announcements */}
      {featureFlags.announcements && (
        <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-50">
            <div className="flex items-center gap-2">
              <Megaphone size={15} className="text-amber-600" />
              <h2 className="text-sm font-semibold text-gray-900">Notices</h2>
              {stats && stats.unreadAnnouncements > 0 && (
                <span className="inline-flex items-center justify-center h-4 w-4 rounded-full text-[10px] font-bold bg-red-500 text-white">
                  {stats.unreadAnnouncements}
                </span>
              )}
            </div>
            <Link href="/dashboard/student/announcements" className="text-xs text-amber-600 hover:underline">
              All notices →
            </Link>
          </div>
          {loading ? (
            <div className="px-5 py-4"><div className="h-10 bg-gray-100 rounded-lg animate-pulse" /></div>
          ) : !stats?.latestAnnouncement ? (
            <EmptyState
              icon={Inbox}
              title="No notices yet"
              sub="Your institute hasn't posted anything yet. Check back later."
            />
          ) : (
            <div className="px-5 py-4">
              <p className="text-sm font-medium text-gray-900">{stats.latestAnnouncement.title}</p>
              <p className="text-xs text-gray-400 mt-0.5">
                {new Date(stats.latestAnnouncement.created_at).toLocaleDateString('en-IN', {
                  day: 'numeric', month: 'short', year: 'numeric',
                })}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Resources */}
      {featureFlags.resources && (
        <Link href="/dashboard/student/resources"
          className="flex items-center justify-between bg-white border border-gray-100 rounded-2xl px-5 py-4 hover:shadow-sm transition">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-teal-50 flex items-center justify-center">
              <BookOpen size={17} className="text-teal-600" />
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-900">
                {loading || stats === null ? 'Resources'
                  : stats.resourceCount === 0 ? 'No resources yet'
                  : `${stats.resourceCount} resource${stats.resourceCount !== 1 ? 's' : ''} available`}
              </p>
              <p className="text-xs text-gray-400">
                {stats?.resourceCount === 0
                  ? 'Your institute will upload study material here.'
                  : 'Study materials, notes & more'}
              </p>
            </div>
          </div>
          <ChevronRight size={16} className="text-gray-300" />
        </Link>
      )}

      {/* Quick info */}
      <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-50">
          <h2 className="text-sm font-semibold text-gray-700">Your Details</h2>
        </div>
        <dl className="divide-y divide-gray-50">
          {[
            { label: 'Roll Number', value: student.roll_number },
            { label: 'Batch',       value: student.batch_name ?? '—' },
            { label: 'Email',       value: student.email ?? '—' },
            { label: 'Phone',       value: student.phone ?? '—' },
          ].map(row => (
            <div key={row.label} className="flex items-center justify-between px-5 py-3">
              <dt className="text-xs text-gray-500">{row.label}</dt>
              <dd className="text-sm font-medium text-gray-900">{row.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  )
}
