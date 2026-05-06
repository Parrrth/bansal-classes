// app/dashboard/admin/page.tsx
'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type Stats = {
  totalStudents: number
  totalBatches: number
  feesPendingCount: number
  attendanceToday: number
  recentStudents: { id: string; name: string; email: string; created_at: string }[]
  upcomingExams: { id: string; title: string; exam_date: string; batch_name: string }[]
  pendingFees: { student_name: string; amount: number; due_date: string }[]
}

const QUICK_ACTIONS = [
  { href: '/dashboard/admin/students/create',  label: 'Add Student',      icon: '➕', color: 'bg-blue-50 text-blue-700 border-blue-100' },
  { href: '/dashboard/admin/batches',          label: 'Manage Batches',   icon: '📚', color: 'bg-purple-50 text-purple-700 border-purple-100' },
  { href: '/dashboard/admin/attendance',       label: 'Take Attendance',  icon: '✅', color: 'bg-green-50 text-green-700 border-green-100' },
  { href: '/dashboard/admin/fees',             label: 'Manage Fees',      icon: '💰', color: 'bg-amber-50 text-amber-700 border-amber-100' },
  { href: '/dashboard/admin/exams',            label: 'Add Exam',         icon: '📝', color: 'bg-red-50 text-red-700 border-red-100' },
  { href: '/dashboard/admin/announcements',    label: 'Post Notice',      icon: '📢', color: 'bg-teal-50 text-teal-700 border-teal-100' },
]

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [today] = useState(new Date().toLocaleDateString('en-IN', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  }))

  useEffect(() => {
    async function loadStats() {
      const [
        { count: totalStudents },
        { count: totalBatches },
        { count: feesPendingCount },
        { data: recentStudents },
        { data: upcomingExams },
        { data: pendingFeesRaw },
      ] = await Promise.all([
        supabase.from('users').select('*', { count: 'exact', head: true }).eq('role', 'student'),
        supabase.from('batches').select('*', { count: 'exact', head: true }),
        supabase.from('fee_installments').select('*', { count: 'exact', head: true }).eq('status', 'UNPAID'),
        supabase.from('users').select('id, name, email, created_at')
          .eq('role', 'student').order('created_at', { ascending: false }).limit(5),
        supabase.from('exams').select('id, title, exam_date, batches(name)')
          .gte('exam_date', new Date().toISOString().split('T')[0])
          .order('exam_date', { ascending: true }).limit(5),
        supabase.from('fee_installments')
          .select('amount, due_date, users(name)')
          .eq('status', 'UNPAID')
          .order('due_date', { ascending: true }).limit(5),
      ])

      setStats({
        totalStudents: totalStudents ?? 0,
        totalBatches: totalBatches ?? 0,
        feesPendingCount: feesPendingCount ?? 0,
        attendanceToday: 0, // will add realtime later
        recentStudents: (recentStudents ?? []) as any,
        upcomingExams: (upcomingExams ?? []).map((e: any) => ({
          id: e.id,
          title: e.title,
          exam_date: e.exam_date,
          // Cast here — Supabase returns the join as array OR object depending on FK type
          batch_name: Array.isArray(e.batches)
            ? (e.batches[0]?.name ?? '—')
            : (e.batches?.name ?? '—'),
        })),
        pendingFees: (pendingFeesRaw ?? []).map((f: any) => ({
          student_name: Array.isArray(f.users)
            ? (f.users[0]?.name ?? '—')
            : (f.users?.name ?? '—'),
          amount: f.amount,
          due_date: f.due_date,
        })),
      })
      setLoading(false)
    }

    loadStats()
  }, [])

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 bg-gray-200 rounded w-48" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-24 bg-gray-200 rounded-xl" />
          ))}
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-16 bg-gray-200 rounded-xl" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-sm text-gray-500 mt-0.5">{today}</p>
        </div>
      </div>

      {/* ── Stat Cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Students"
          value={stats?.totalStudents ?? 0}
          icon="🎓"
          color="bg-blue-50 text-blue-700"
          href="/dashboard/admin/students"
        />
        <StatCard
          label="Total Batches"
          value={stats?.totalBatches ?? 0}
          icon="📚"
          color="bg-purple-50 text-purple-700"
          href="/dashboard/admin/batches"
        />
        <StatCard
          label="Fees Pending"
          value={stats?.feesPendingCount ?? 0}
          icon="💰"
          color="bg-amber-50 text-amber-700"
          href="/dashboard/admin/fees"
          alert={stats ? stats.feesPendingCount > 0 : false}
        />
        <StatCard
          label="Exams Upcoming"
          value={stats?.upcomingExams?.length ?? 0}
          icon="📝"
          color="bg-red-50 text-red-700"
          href="/dashboard/admin/exams"
        />
      </div>

      {/* ── Quick Actions ── */}
      <div>
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">
          Quick Actions
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {QUICK_ACTIONS.map(action => (
            <Link
              key={action.href}
              href={action.href}
              className={`flex flex-col items-center gap-2 p-4 rounded-xl border
                          text-center text-sm font-medium transition
                          hover:shadow-sm hover:-translate-y-0.5 ${action.color}`}
            >
              <span className="text-2xl">{action.icon}</span>
              <span className="text-xs leading-tight">{action.label}</span>
            </Link>
          ))}
        </div>
      </div>

      {/* ── Two column: Recent Students + Upcoming Exams ── */}
      <div className="grid lg:grid-cols-2 gap-6">

        {/* Recent Students */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-900">Recently Added Students</h2>
            <Link href="/dashboard/admin/students"
                  className="text-xs text-blue-600 hover:underline">
              View all →
            </Link>
          </div>
          <div className="divide-y divide-gray-50">
            {stats?.recentStudents?.length === 0 && (
              <p className="px-5 py-8 text-sm text-gray-400 text-center">No students yet</p>
            )}
            {stats?.recentStudents?.map(s => (
              <div key={s.id} className="flex items-center justify-between px-5 py-3">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-blue-100 flex items-center justify-center
                                  text-blue-700 text-xs font-semibold flex-shrink-0">
                    {s.name?.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900">{s.name}</p>
                    <p className="text-xs text-gray-400">{s.email}</p>
                  </div>
                </div>
                <span className="text-xs text-gray-400">
                  {new Date(s.created_at).toLocaleDateString('en-IN')}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Upcoming Exams */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-900">Upcoming Exams</h2>
            <Link href="/dashboard/admin/exams"
                  className="text-xs text-blue-600 hover:underline">
              View all →
            </Link>
          </div>
          <div className="divide-y divide-gray-50">
            {stats?.upcomingExams?.length === 0 && (
              <p className="px-5 py-8 text-sm text-gray-400 text-center">No upcoming exams</p>
            )}
            {stats?.upcomingExams?.map(e => (
              <div key={e.id} className="flex items-center justify-between px-5 py-3">
                <div>
                  <p className="text-sm font-medium text-gray-900">{e.title}</p>
                  <p className="text-xs text-gray-400">{e.batch_name}</p>
                </div>
                <span className="text-xs font-medium text-red-600 bg-red-50
                                 px-2 py-1 rounded-full">
                  {new Date(e.exam_date).toLocaleDateString('en-IN')}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Pending Fees ── */}
      {stats && stats.pendingFees.length > 0 && (
        <div className="bg-white rounded-xl border border-amber-200 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-amber-100 bg-amber-50">
            <h2 className="text-sm font-semibold text-amber-800">
              ⚠️ Overdue / Pending Fee Installments
            </h2>
            <Link href="/dashboard/admin/fees"
                  className="text-xs text-amber-700 hover:underline">
              Manage →
            </Link>
          </div>
          <div className="divide-y divide-gray-50">
            {stats.pendingFees.map((f, i) => (
              <div key={i} className="flex items-center justify-between px-5 py-3">
                <p className="text-sm font-medium text-gray-900">{f.student_name}</p>
                <div className="flex items-center gap-4 text-sm">
                  <span className="text-gray-500 text-xs">
                    Due: {new Date(f.due_date).toLocaleDateString('en-IN')}
                  </span>
                  <span className="font-semibold text-amber-700">
                    ₹{Number(f.amount).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

    </div>
  )
}

// ── StatCard sub-component ─────────────────────────────────────────────────────
function StatCard({
  label, value, icon, color, href, alert = false
}: {
  label: string
  value: number
  icon: string
  color: string
  href: string
  alert?: boolean
}) {
  return (
    <Link href={href}
          className="bg-white border border-gray-200 rounded-xl p-4
                     hover:shadow-sm hover:-translate-y-0.5 transition
                     flex flex-col gap-3 relative overflow-hidden">
      {alert && (
        <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-amber-500" />
      )}
      <div className={`h-10 w-10 rounded-lg flex items-center justify-center text-lg ${color}`}>
        {icon}
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-900 tabular-nums">{value}</p>
        <p className="text-xs text-gray-500 mt-0.5">{label}</p>
      </div>
    </Link>
  )
}