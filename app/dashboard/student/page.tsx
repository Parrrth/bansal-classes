'use client'
// app/dashboard/student/page.tsx
// P1 — Student Dashboard Home
// Audit fixes: ISSUE-001,002,003,004,005,006 resolved.
// UI: professional, student-focused, mobile-first.

import { useEffect, useState } from 'react'
import { useStudentContext } from '@/context/StudentContext'
import { useGlobalConfig } from '@/context/GlobalConfigContext'
import Link from 'next/link'
import {
  CalendarCheck2, ClipboardList, IndianRupee, BookOpen,
  Megaphone, ChevronRight, GraduationCap, FileText,
  TrendingUp, Bell, LayoutGrid, User,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

// ─── Types ────────────────────────────────────────────────────────────────────

type LiveStats = {
  attendancePct: number | null
  totalClasses: number
  presentClasses: number
  // ISSUE-001/003 FIX: correct column names from DB schema (title, exam_date — not name/date)
  upcomingExams: { id: string; title: string; exam_date: string }[]
  feeDue: number
  feeDueDate: string | null
  latestAnnouncement: { id: string; title: string; created_at: string } | null
  unreadAnnouncements: number
  resourceCount: number
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-lg bg-gray-100 ${className}`}
      aria-hidden="true"
    />
  )
}

function StatCardSkeleton() {
  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <Skeleton className="h-9 w-9 rounded-xl" />
        <Skeleton className="h-4 w-16 rounded" />
      </div>
      <Skeleton className="h-7 w-24 rounded" />
      <Skeleton className="h-3 w-32 rounded" />
    </div>
  )
}

// ─── Empty state ──────────────────────────────────────────────────────────────

function EmptyState({
  icon: Icon,
  title,
  sub,
  href,
  cta,
  accent,
}: {
  icon: React.ElementType
  title: string
  sub: string
  href?: string
  cta?: string
  accent: string
}) {
  return (
    <div className="flex flex-col items-center justify-center py-10 px-4 text-center gap-3">
      <div
        className="h-12 w-12 rounded-2xl flex items-center justify-center"
        style={{ background: `${accent}18` }}
      >
        <Icon size={22} style={{ color: accent }} strokeWidth={1.5} />
      </div>
      <div>
        <p className="text-sm font-semibold text-gray-700">{title}</p>
        <p className="text-xs text-gray-400 mt-0.5 max-w-xs">{sub}</p>
      </div>
      {href && cta && (
        <Link
          href={href}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-white px-4 py-2 rounded-xl transition-opacity hover:opacity-90"
          style={{ background: accent }}
        >
          {cta} <ChevronRight size={13} />
        </Link>
      )}
    </div>
  )
}

// ─── Stat Card ─────────────────────────────────────────────────────────────────

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  accent,
  href,
  ring,
}: {
  icon: React.ElementType
  label: string
  value: string
  sub?: string
  accent: string
  href?: string
  ring?: number | null   // 0-100 for circular progress
}) {
  const card = (
    <div
      className="group relative rounded-2xl border border-gray-100 bg-white p-5 shadow-sm hover:shadow-md transition-shadow duration-200 flex flex-col gap-3 h-full"
    >
      <div className="flex items-start justify-between">
        {/* Ring or plain icon */}
        {ring != null ? (
          <div className="relative h-10 w-10 flex-shrink-0">
            <svg viewBox="0 0 40 40" className="h-10 w-10 -rotate-90">
              <circle cx="20" cy="20" r="16" fill="none" stroke="#f3f4f6" strokeWidth="4" />
              <circle
                cx="20" cy="20" r="16" fill="none"
                stroke={accent}
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={`${2 * Math.PI * 16}`}
                strokeDashoffset={`${2 * Math.PI * 16 * (1 - ring / 100)}`}
                className="transition-all duration-700"
              />
            </svg>
            <Icon
              size={14}
              className="absolute inset-0 m-auto"
              style={{ color: accent }}
              strokeWidth={2}
            />
          </div>
        ) : (
          <div
            className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: `${accent}15` }}
          >
            <Icon size={18} style={{ color: accent }} strokeWidth={2} />
          </div>
        )}
        {href && (
          <ChevronRight
            size={15}
            className="text-gray-300 group-hover:text-gray-500 transition-colors mt-1"
          />
        )}
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-900 leading-tight">{value}</p>
        <p className="text-xs font-medium text-gray-500 mt-0.5">{label}</p>
        {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
      </div>
    </div>
  )

  return href ? (
    <Link href={href} className="focus-visible:outline-none focus-visible:ring-2 rounded-2xl" style={{ '--tw-ring-color': accent } as React.CSSProperties}>
      {card}
    </Link>
  ) : card
}

// ─── Quick Action ──────────────────────────────────────────────────────────────

function QuickAction({
  icon: Icon,
  label,
  href,
  accent,
}: {
  icon: React.ElementType
  label: string
  href: string
  accent: string
}) {
  return (
    <Link
      href={href}
      className="flex flex-col items-center gap-2 p-4 rounded-2xl border border-gray-100 bg-white hover:border-transparent hover:shadow-md transition-all duration-200 group"
    >
      <div
        className="h-11 w-11 rounded-xl flex items-center justify-center transition-colors"
        style={{ background: `${accent}15` }}
      >
        <Icon
          size={20}
          strokeWidth={1.75}
          style={{ color: accent }}
          className="group-hover:scale-110 transition-transform duration-200"
        />
      </div>
      <span className="text-xs font-semibold text-gray-600 text-center leading-tight">{label}</span>
    </Link>
  )
}

// ─── Main Page ─────────────────────────────────────────────────────────────────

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
      const supabase = createClient()
      const sid = student!.id

      // ISSUE-001/003 FIX: select 'title,exam_date' — not 'name,date'
      // ISSUE-002 FIX: scope to student's batch_id (guard null → skip if no batch)
      // ISSUE-005 FIX: scope resources count to tenant_id

      const examQuery = student!.batch_id
        ? supabase
            .from('exams')
            .select('id,title,exam_date')
            .gte('exam_date', todayISO)
            .eq('batch_id', student!.batch_id)
            .order('exam_date', { ascending: true })
            .limit(3)
        : Promise.resolve({ data: [] as { id: string; title: string; exam_date: string }[] })

      const resourceQuery = student!.tenant_id
        ? supabase
            .from('resources')
            .select('*', { count: 'exact', head: true })
            .eq('tenant_id', student!.tenant_id)
        : Promise.resolve({ count: 0 })

      // ISSUE-004 FIX: build the Supabase query first, then wrap the entire
      // thing in Promise.resolve() so .catch() is available on a real Promise
      // (Supabase returns PromiseLike which lacks .catch()).
      const unreadQuery = Promise.resolve(
        supabase
          .from('announcement_reads')
          .select('*', { count: 'exact', head: true })
          .eq('student_id', sid)
          .then((r) => r)
      ).catch(() => ({ count: 0 }))

      const [
        { data: attRows },
        { data: examRows },
        { data: feeRows },
        { data: annoRows },
        unreadResult,
        resourceResult,
      ] = await Promise.all([
        supabase.from('attendance').select('status').eq('student_id', sid),
        examQuery,
        supabase
          .from('fee_installments')
          .select('amount,due_date')
          .eq('student_id', sid)
          .eq('status', 'pending')
          .order('due_date', { ascending: true })
          .limit(1),
        supabase
          .from('announcements')
          .select('id,title,created_at')
          .order('created_at', { ascending: false })
          .limit(1),
        unreadQuery,
        resourceQuery,
      ])

      const present = (attRows ?? []).filter((r) => r.status === 'present').length
      const total = (attRows ?? []).length
      const latestAnno = annoRows?.[0] ?? null
      // ISSUE-004: safe unread count — use 0 if error or table missing
      const reads = ('count' in unreadResult ? unreadResult.count : 0) ?? 0
      const unread = latestAnno ? 1 - Math.min(reads, 1) : 0

      setStats({
        attendancePct: total > 0 ? Math.round((present / total) * 100) : null,
        totalClasses: total,
        presentClasses: present,
        // ISSUE-001/003 FIX: correct field names
        upcomingExams: (examRows ?? []) as { id: string; title: string; exam_date: string }[],
        feeDue: feeRows?.[0]?.amount ?? 0,
        feeDueDate: feeRows?.[0]?.due_date ?? null,
        latestAnnouncement: latestAnno
          ? { id: latestAnno.id, title: latestAnno.title, created_at: latestAnno.created_at }
          : null,
        unreadAnnouncements: unread,
        resourceCount: ('count' in resourceResult ? resourceResult.count : 0) ?? 0,
      })
      setLoading(false)
    }

    load()
  }, [loaded, student, todayISO])

  // ── Context loading ──────────────────────────────────────────────────────────

  if (!loaded) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div
            className="h-10 w-10 rounded-full border-4 border-t-transparent animate-spin"
            style={{ borderColor: `${accent}30`, borderTopColor: accent }}
          />
          <p className="text-sm text-gray-400">Loading your dashboard…</p>
        </div>
      </div>
    )
  }

  if (!student) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-6">
        <div className="text-center max-w-sm">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-red-50 flex items-center justify-center mb-4">
            <User size={26} className="text-red-400" strokeWidth={1.5} />
          </div>
          <h2 className="text-lg font-bold text-gray-800">Profile Not Found</h2>
          <p className="text-sm text-gray-500 mt-1">
            Your account isn&apos;t linked to a student record. Please contact your institute.
          </p>
        </div>
      </div>
    )
  }

  // ── Derived ──────────────────────────────────────────────────────────────────

  const initials = student.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('')

  const greeting = (() => {
    const h = new Date().getHours()
    if (h < 12) return 'Good morning'
    if (h < 17) return 'Good afternoon'
    return 'Good evening'
  })()

  const attPct = stats?.attendancePct ?? null
  const attColor = attPct == null ? '#6b7280' : attPct >= 75 ? '#22c55e' : attPct >= 60 ? '#f59e0b' : '#ef4444'
  const attLabel = attPct == null ? '—' : `${attPct}%`

  const fmtCurrency = (n: number) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)

  const fmtDate = (d: string) =>
    new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

  const daysUntil = (d: string) => {
    const diff = Math.ceil((new Date(d).getTime() - Date.now()) / 86400000)
    return diff
  }

  // ── JSX ──────────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-gray-50/60">
      <div className="mx-auto max-w-5xl px-4 py-6 space-y-6">

        {/* ── Header / Greeting ───────────────────────────────────────────────── */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            {/* Avatar */}
            <div
              className="h-14 w-14 rounded-2xl flex items-center justify-center text-white text-lg font-bold shadow-sm flex-shrink-0"
              style={{ background: `linear-gradient(135deg, ${accent}, ${accent}cc)` }}
              aria-label={`Avatar for ${student.name}`}
            >
              {initials}
            </div>
            <div>
              <p className="text-xs font-medium text-gray-400 mb-0.5">{greeting} 👋</p>
              <h1 className="text-xl font-bold text-gray-900 leading-tight">{student.name}</h1>
              <div className="flex flex-wrap items-center gap-2 mt-1.5">
                {student.batch_name && (
                  <span
                    className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full"
                    style={{ background: `${accent}15`, color: accent }}
                  >
                    <GraduationCap size={11} />
                    {student.batch_name}
                  </span>
                )}
                {student.student_code && (
                  <span className="inline-flex items-center text-xs font-mono font-medium px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-500">
                    #{student.student_code}
                  </span>
                )}
                {student.roll_number && (
                  <span className="inline-flex items-center text-xs font-medium px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-500">
                    Roll {student.roll_number}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Notifications bell */}
          {featureFlags?.announcements && (
            <Link
              href="/dashboard/student/announcements"
              className="relative h-10 w-10 rounded-xl bg-white border border-gray-100 shadow-sm flex items-center justify-center hover:shadow-md transition-shadow flex-shrink-0"
              aria-label="Announcements"
            >
              <Bell size={18} className="text-gray-500" strokeWidth={1.75} />
              {(stats?.unreadAnnouncements ?? 0) > 0 && (
                <span
                  className="absolute -top-1 -right-1 h-4 w-4 rounded-full text-white text-[10px] font-bold flex items-center justify-center"
                  style={{ background: accent }}
                >
                  {stats!.unreadAnnouncements}
                </span>
              )}
            </Link>
          )}
        </div>

        {/* ── 4-Stat Strip ────────────────────────────────────────────────────── */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {loading ? (
            <>
              <StatCardSkeleton />
              <StatCardSkeleton />
              <StatCardSkeleton />
              <StatCardSkeleton />
            </>
          ) : (
            <>
              {/* Attendance */}
              {featureFlags?.attendance && (
                <StatCard
                  icon={CalendarCheck2}
                  label="Attendance"
                  value={attLabel}
                  sub={stats ? `${stats.presentClasses}/${stats.totalClasses} classes` : '—'}
                  accent={attPct != null ? attColor : accent}
                  href="/dashboard/student/attendance"
                  ring={attPct}
                />
              )}

              {/* Fee Due */}
              {featureFlags?.fees && (
                <StatCard
                  icon={IndianRupee}
                  label="Fee Due"
                  value={stats?.feeDue ? fmtCurrency(stats.feeDue) : '₹0'}
                  sub={stats?.feeDueDate ? `Due ${fmtDate(stats.feeDueDate)}` : 'No pending dues'}
                  accent={stats?.feeDue ? '#ef4444' : '#22c55e'}
                  href="/dashboard/student/fees"
                />
              )}

              {/* Upcoming Exams */}
              {featureFlags?.exams && (
                <StatCard
                  icon={ClipboardList}
                  label="Upcoming Exams"
                  value={String(stats?.upcomingExams.length ?? 0)}
                  sub={
                    stats?.upcomingExams[0]
                      ? `Next: ${stats.upcomingExams[0].title}`
                      : 'No exams scheduled'
                  }
                  accent={accent}
                  href="/dashboard/student/exams"
                />
              )}

              {/* Resources */}
              {featureFlags?.resources && (
                <StatCard
                  icon={BookOpen}
                  label="Resources"
                  value={String(stats?.resourceCount ?? 0)}
                  sub="Study materials"
                  accent={accent}
                  href="/dashboard/student/resources"
                />
              )}
            </>
          )}
        </div>

        {/* ── Upcoming Exams Card ──────────────────────────────────────────────── */}
        {featureFlags?.exams && (
          <div className="rounded-2xl border border-gray-100 bg-white shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-50">
              <div className="flex items-center gap-2">
                <ClipboardList size={16} style={{ color: accent }} strokeWidth={2} />
                <h2 className="text-sm font-bold text-gray-800">Upcoming Exams</h2>
              </div>
              <Link
                href="/dashboard/student/exams"
                className="text-xs font-semibold flex items-center gap-1 hover:opacity-80 transition-opacity"
                style={{ color: accent }}
              >
                View all <ChevronRight size={13} />
              </Link>
            </div>

            {loading ? (
              <div className="p-5 space-y-3">
                {[1, 2].map((i) => (
                  <div key={i} className="flex items-center gap-3">
                    <Skeleton className="h-10 w-10 rounded-xl flex-shrink-0" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-3.5 w-48 rounded" />
                      <Skeleton className="h-3 w-24 rounded" />
                    </div>
                    <Skeleton className="h-6 w-16 rounded-full" />
                  </div>
                ))}
              </div>
            ) : stats?.upcomingExams.length ? (
              <ul className="divide-y divide-gray-50">
                {stats.upcomingExams.map((e) => {
                  const days = daysUntil(e.exam_date)
                  const urgency =
                    days <= 2 ? { bg: '#fee2e2', text: '#dc2626', label: days === 0 ? 'Today!' : days === 1 ? 'Tomorrow' : `${days}d` }
                    : days <= 7 ? { bg: '#fef3c7', text: '#d97706', label: `${days}d` }
                    : { bg: `${accent}15`, text: accent, label: `${days}d` }

                  return (
                    <li key={e.id} className="flex items-center gap-3 px-5 py-3.5 hover:bg-gray-50/70 transition-colors">
                      <div
                        className="h-10 w-10 rounded-xl flex flex-col items-center justify-center flex-shrink-0"
                        style={{ background: urgency.bg }}
                      >
                        <span className="text-xs font-bold leading-none" style={{ color: urgency.text }}>
                          {new Date(e.exam_date).toLocaleDateString('en-IN', { day: '2-digit' })}
                        </span>
                        <span className="text-[10px] font-medium leading-none mt-0.5" style={{ color: urgency.text }}>
                          {new Date(e.exam_date).toLocaleDateString('en-IN', { month: 'short' })}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-800 truncate">{e.title}</p>
                        <p className="text-xs text-gray-400 mt-0.5">
                          {new Date(e.exam_date).toLocaleDateString('en-IN', {
                            weekday: 'short', day: 'numeric', month: 'long',
                          })}
                        </p>
                      </div>
                      <span
                        className="inline-flex items-center text-[11px] font-bold px-2.5 py-1 rounded-full flex-shrink-0"
                        style={{ background: urgency.bg, color: urgency.text }}
                      >
                        {urgency.label}
                      </span>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <EmptyState
                icon={ClipboardList}
                title="No upcoming exams"
                sub="You're all clear! Check back later for scheduled tests."
                accent={accent}
              />
            )}
          </div>
        )}

        {/* ── Latest Announcement ──────────────────────────────────────────────── */}
        {featureFlags?.announcements && (
          <div className="rounded-2xl border border-gray-100 bg-white shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-50">
              <div className="flex items-center gap-2">
                <Megaphone size={16} style={{ color: accent }} strokeWidth={2} />
                <h2 className="text-sm font-bold text-gray-800">Latest Announcement</h2>
              </div>
              <Link
                href="/dashboard/student/announcements"
                className="text-xs font-semibold flex items-center gap-1 hover:opacity-80 transition-opacity"
                style={{ color: accent }}
              >
                All <ChevronRight size={13} />
              </Link>
            </div>

            {loading ? (
              <div className="p-5 space-y-2">
                <Skeleton className="h-4 w-3/4 rounded" />
                <Skeleton className="h-3 w-1/3 rounded" />
              </div>
            ) : stats?.latestAnnouncement ? (
              <Link
                href="/dashboard/student/announcements"
                className="flex items-start gap-3 px-5 py-4 hover:bg-gray-50/70 transition-colors group"
              >
                <div
                  className="h-9 w-9 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5"
                  style={{ background: `${accent}15` }}
                >
                  <Megaphone size={16} style={{ color: accent }} strokeWidth={1.75} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-800 leading-snug group-hover:underline underline-offset-2 truncate">
                    {stats.latestAnnouncement.title}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">
                    {new Date(stats.latestAnnouncement.created_at).toLocaleDateString('en-IN', {
                      day: 'numeric', month: 'long', year: 'numeric',
                    })}
                  </p>
                </div>
                <ChevronRight size={16} className="text-gray-300 group-hover:text-gray-500 transition-colors mt-1 flex-shrink-0" />
              </Link>
            ) : (
              <EmptyState
                icon={Megaphone}
                title="No announcements yet"
                sub="Important updates from your institute will appear here."
                accent={accent}
              />
            )}
          </div>
        )}

        {/* ── Quick Access Grid ────────────────────────────────────────────────── */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <LayoutGrid size={14} className="text-gray-400" />
            <h2 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Quick Access</h2>
          </div>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
            {featureFlags?.exams && (
              <QuickAction icon={ClipboardList} label="Exams" href="/dashboard/student/exams" accent={accent} />
            )}
            {featureFlags?.attendance && (
              <QuickAction icon={CalendarCheck2} label="Attendance" href="/dashboard/student/attendance" accent={accent} />
            )}
            {featureFlags?.fees && (
              <QuickAction icon={IndianRupee} label="Fees" href="/dashboard/student/fees" accent={accent} />
            )}
            {featureFlags?.resources && (
              <QuickAction icon={BookOpen} label="Resources" href="/dashboard/student/resources" accent={accent} />
            )}
            {featureFlags?.exams && (
              <QuickAction icon={TrendingUp} label="Results" href="/dashboard/student/results" accent={accent} />
            )}
            {featureFlags?.announcements && (
              <QuickAction icon={Megaphone} label="Notices" href="/dashboard/student/announcements" accent={accent} />
            )}
            <QuickAction icon={FileText} label="Profile" href="/dashboard/student/profile" accent={accent} />
          </div>
        </div>

        {/* ── Attendance Detail ────────────────────────────────────────────────── */}
        {featureFlags?.attendance && (
          <div className="rounded-2xl border border-gray-100 bg-white shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-50">
              <div className="flex items-center gap-2">
                <CalendarCheck2 size={16} style={{ color: accent }} strokeWidth={2} />
                <h2 className="text-sm font-bold text-gray-800">Attendance Overview</h2>
              </div>
              <Link
                href="/dashboard/student/attendance"
                className="text-xs font-semibold flex items-center gap-1 hover:opacity-80 transition-opacity"
                style={{ color: accent }}
              >
                Details <ChevronRight size={13} />
              </Link>
            </div>

            {loading ? (
              <div className="p-5 space-y-3">
                <Skeleton className="h-3 w-full rounded-full" />
                <div className="flex justify-between">
                  <Skeleton className="h-3 w-20 rounded" />
                  <Skeleton className="h-3 w-20 rounded" />
                </div>
              </div>
            ) : stats ? (
              <div className="px-5 py-4 space-y-3">
                {/* Progress bar */}
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-xs font-medium text-gray-500">
                      {stats.presentClasses} present out of {stats.totalClasses} classes
                    </span>
                    <span
                      className="text-sm font-bold"
                      style={{ color: attPct != null ? attColor : '#9ca3af' }}
                    >
                      {attLabel}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-gray-100 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${attPct ?? 0}%`,
                        background: attPct != null ? attColor : '#d1d5db',
                      }}
                    />
                  </div>
                </div>

                {/* Status message */}
                {attPct != null && (
                  <div
                    className="flex items-center gap-2 text-xs font-medium px-3 py-2 rounded-lg"
                    style={{
                      background:
                        attPct >= 75 ? '#f0fdf4' : attPct >= 60 ? '#fffbeb' : '#fef2f2',
                      color: attColor,
                    }}
                  >
                    {attPct >= 75 ? '✅ Great attendance! Keep it up.' :
                     attPct >= 60 ? '⚠️ Attendance below 75%. Try to attend more classes.' :
                     '🚨 Critical attendance! You may be debarred from exams.'}
                  </div>
                )}
              </div>
            ) : (
              <EmptyState
                icon={CalendarCheck2}
                title="No attendance data"
                sub="Attendance records will appear here once your institute marks them."
                accent={accent}
              />
            )}
          </div>
        )}

      </div>
    </div>
  )
}
