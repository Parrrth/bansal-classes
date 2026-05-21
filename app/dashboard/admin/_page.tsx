'use client'
// app/dashboard/admin/_page.tsx
// Full admin dashboard UI

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type MonthlyCollection = { month: string; collected: number; waived: number }

type Stats = {
  totalStudents: number
  totalBatches: number
  feesPendingCount: number
  overdueCount: number
  defaulterCount: number
  totalCollectedMonth: number
  recentStudents: { id: string; name: string; login_email: string; updated_at: string }[]
  upcomingExams: { id: string; name: string; date: string; batch_name: string }[]
  overdueFees: { student_name: string; amount: number; due_date: string }[]
  monthlyData: MonthlyCollection[]
}

const QUICK_ACTIONS = [
  { href: '/dashboard/admin/students/create',  label: 'Add Student',     icon: '➕', color: 'bg-blue-50 text-blue-700 border-blue-100' },
  { href: '/dashboard/admin/students/import',  label: 'Import CSV',      icon: '📥', color: 'bg-sky-50 text-sky-700 border-sky-100' },
  { href: '/dashboard/admin/batches',          label: 'Manage Batches',  icon: '📚', color: 'bg-purple-50 text-purple-700 border-purple-100' },
  { href: '/dashboard/admin/attendance',       label: 'Take Attendance', icon: '✅', color: 'bg-green-50 text-green-700 border-green-100' },
  { href: '/dashboard/admin/fees',             label: 'Manage Fees',     icon: '💰', color: 'bg-amber-50 text-amber-700 border-amber-100' },
  { href: '/dashboard/admin/fees/defaulters',  label: 'Fee Defaulters',  icon: '🚨', color: 'bg-red-50 text-red-700 border-red-100' },
  { href: '/dashboard/admin/exams',            label: 'Add Exam',        icon: '📝', color: 'bg-indigo-50 text-indigo-700 border-indigo-100' },
  { href: '/dashboard/admin/announcements',    label: 'Post Notice',     icon: '📢', color: 'bg-teal-50 text-teal-700 border-teal-100' },
]

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError]   = useState<string | null>(null)

  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  })
  const todayISO = new Date().toISOString().split('T')[0]

  useEffect(() => {
    async function loadStats() {
      try {
        const sixMonthsAgo = new Date()
        sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5)
        sixMonthsAgo.setDate(1)
        const sixMonthsAgoISO = sixMonthsAgo.toISOString().split('T')[0]

        // Run all queries — use individual error checks, not destructuring that can throw
        const results = await Promise.all([
          supabase.from('students').select('*', { count: 'exact', head: true }).eq('account_status', 'ACTIVE'),
          supabase.from('batches').select('*', { count: 'exact', head: true }).eq('is_active', true),
          // FIX: PostgREST .not('in') syntax must NOT have extra quotes around values
          supabase.from('fee_installments').select('*', { count: 'exact', head: true })
            .not('status', 'in', '(paid,waived)'),
          supabase.from('fee_installments').select('*', { count: 'exact', head: true })
            .lt('due_date', todayISO).eq('status', 'pending'),
          supabase.from('students').select('id, name, login_email, updated_at')
            .eq('account_status', 'ACTIVE')
            .order('updated_at', { ascending: false }).limit(5),
          supabase.from('exams').select('id, name, date, batches(name)')
            .gte('date', todayISO)
            .order('date', { ascending: true }).limit(5),
          supabase.from('fee_installments')
            .select('amount, due_date, students(name)')
            .lt('due_date', todayISO)
            .eq('status', 'pending')
            .order('due_date', { ascending: true }).limit(10),
          supabase.from('fee_installments')
            .select('amount, status, paid_at')
            .in('status', ['paid', 'waived'])
            .gte('paid_at', sixMonthsAgoISO),
        ])

        const [r0, r1, r2, r3, r4, r5, r6, r7] = results

        const totalStudents    = r0.count ?? 0
        const totalBatches     = r1.count ?? 0
        const feesPendingCount = r2.count ?? 0
        const overdueCount     = r3.count ?? 0
        const recentStudents   = (r4.data ?? []) as { id: string; name: string; login_email: string; updated_at: string }[]
        const overdueFeesRaw   = r6.data ?? []
        const paidFeesRaw      = r7.data ?? []

        const upcomingExams = (r5.data ?? []).map((e: any) => ({
          id:         e.id,
          name:       e.name,
          date:       e.date,
          batch_name: Array.isArray(e.batches)
            ? (e.batches[0]?.name ?? '—')
            : (e.batches?.name   ?? '—'),
        }))

        const overdueFees = overdueFeesRaw.map((f: any) => ({
          student_name: Array.isArray(f.students)
            ? (f.students[0]?.name ?? '—')
            : (f.students?.name   ?? '—'),
          amount:   f.amount,
          due_date: f.due_date,
        }))

        // Count defaulters: students with 2+ overdue installments
        const overdueGrouped: Record<string, number> = {}
        overdueFeesRaw.forEach((f: any) => {
          const key = f.student_id ?? f.students?.id ?? 'x'
          overdueGrouped[key] = (overdueGrouped[key] ?? 0) + 1
        })
        const defaulterCount = Object.values(overdueGrouped).filter(c => c >= 2).length

        // Monthly fee chart data
        const monthMap: Record<string, MonthlyCollection> = {}
        paidFeesRaw.forEach((f: any) => {
          if (!f.paid_at) return
          const d     = new Date(f.paid_at)
          const key   = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
          const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })
          if (!monthMap[key]) monthMap[key] = { month: label, collected: 0, waived: 0 }
          if (f.status === 'paid')   monthMap[key].collected += Number(f.amount)
          if (f.status === 'waived') monthMap[key].waived    += Number(f.amount)
        })
        const monthlyData = Object.entries(monthMap)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([, v]) => v)

        const thisMonthKey = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`
        const totalCollectedMonth = monthMap[thisMonthKey]?.collected ?? 0

        setStats({
          totalStudents, totalBatches, feesPendingCount, overdueCount,
          defaulterCount, totalCollectedMonth,
          recentStudents, upcomingExams, overdueFees, monthlyData,
        })
      } catch (err: any) {
        console.error('[Dashboard] loadStats error:', err)
        setError(err?.message ?? 'Failed to load dashboard data')
      } finally {
        setLoading(false)
      }
    }
    loadStats()
  }, [todayISO])

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 bg-gray-200 rounded w-48" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-24 bg-gray-200 rounded-xl" />)}
        </div>
        <div className="h-48 bg-gray-200 rounded-xl" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[...Array(4)].map((_, i) => <div key={i} className="h-20 bg-gray-200 rounded-xl" />)}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <div className="text-4xl">⚠️</div>
        <h2 className="text-lg font-semibold text-gray-800">Dashboard failed to load</h2>
        <p className="text-sm text-gray-500 max-w-sm text-center">{error}</p>
        <button
          onClick={() => { setError(null); setLoading(true) }}
          className="px-5 py-2 bg-teal-700 text-white rounded-lg text-sm font-medium hover:bg-teal-800 transition"
        >
          Retry
        </button>
      </div>
    )
  }

  const maxMonthly = Math.max(...(stats?.monthlyData.map(m => m.collected + m.waived) ?? [1]), 1)

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-sm text-gray-500 mt-0.5">{today}</p>
      </div>

      {stats && stats.overdueCount > 0 && (
        <div className="flex items-center justify-between bg-red-50 border border-red-200 rounded-xl px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="text-xl">🚨</span>
            <div>
              <p className="text-sm font-semibold text-red-800">
                {stats.overdueCount} overdue fee installment{stats.overdueCount > 1 ? 's' : ''}
                {stats.defaulterCount > 0 && (
                  <span className="ml-2 text-xs font-normal text-red-600">
                    ({stats.defaulterCount} student{stats.defaulterCount > 1 ? 's' : ''} defaulting)
                  </span>
                )}
              </p>
              <p className="text-xs text-red-600 mt-0.5">Due dates have passed — action required</p>
            </div>
          </div>
          <div className="flex gap-2">
            {stats.defaulterCount > 0 && (
              <Link href="/dashboard/admin/fees/defaulters"
                className="text-xs font-semibold text-red-700 border border-red-300 px-3 py-1.5 rounded-lg hover:bg-red-100 transition">
                Defaulters →
              </Link>
            )}
            <Link href="/dashboard/admin/fees"
              className="text-xs font-semibold text-red-700 border border-red-300 px-3 py-1.5 rounded-lg hover:bg-red-100 transition">
              View Fees →
            </Link>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Active Students"   value={stats?.totalStudents ?? 0}         icon="🎓" color="bg-blue-50 text-blue-700"    href="/dashboard/admin/students" />
        <StatCard label="Active Batches"    value={stats?.totalBatches ?? 0}          icon="📚" color="bg-purple-50 text-purple-700" href="/dashboard/admin/batches" />
        <StatCard label="Fees Pending"      value={stats?.feesPendingCount ?? 0}      icon="💰" color="bg-amber-50 text-amber-700"   href="/dashboard/admin/fees" alert={(stats?.feesPendingCount ?? 0) > 0} />
        <StatCard label="Upcoming Exams"    value={stats?.upcomingExams?.length ?? 0} icon="📝" color="bg-indigo-50 text-indigo-700" href="/dashboard/admin/exams" />
      </div>

      {stats && stats.monthlyData.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-gray-900">Monthly Fee Collection</h2>
              <p className="text-xs text-gray-400">Last 6 months · Cash collected only</p>
            </div>
            <div className="text-right">
              <p className="text-lg font-bold text-emerald-700">
                ₹{(stats.totalCollectedMonth).toLocaleString('en-IN')}
              </p>
              <p className="text-xs text-gray-400">This month</p>
            </div>
          </div>
          <div className="flex items-end gap-3 h-32">
            {stats.monthlyData.map((m, i) => {
              const total        = m.collected + m.waived
              const collectedPct = total > 0 ? (m.collected / maxMonthly) * 100 : 0
              const waivedPct    = total > 0 ? (m.waived    / maxMonthly) * 100 : 0
              const isLast       = i === stats.monthlyData.length - 1
              return (
                <div key={m.month} className="flex-1 flex flex-col items-center gap-1 group">
                  <div className="opacity-0 group-hover:opacity-100 transition text-[10px] text-center bg-gray-800 text-white rounded px-2 py-1 whitespace-nowrap mb-1">
                    ₹{m.collected.toLocaleString('en-IN')} collected
                    {m.waived > 0 && <><br/>₹{m.waived.toLocaleString('en-IN')} waived</>}
                  </div>
                  <div className="w-full flex flex-col-reverse rounded-t-md overflow-hidden" style={{ height: '90px' }}>
                    {m.waived > 0 && (
                      <div className="w-full bg-gray-200 transition-all" style={{ height: `${waivedPct}%` }} />
                    )}
                    <div
                      className={`w-full transition-all ${isLast ? 'bg-emerald-500' : 'bg-emerald-300'}`}
                      style={{ height: `${collectedPct}%` }}
                    />
                  </div>
                  <span className={`text-[10px] ${isLast ? 'font-semibold text-gray-700' : 'text-gray-400'}`}>
                    {m.month}
                  </span>
                </div>
              )
            })}
          </div>
          <div className="flex gap-4 mt-3">
            <div className="flex items-center gap-1.5 text-xs text-gray-500">
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400 inline-block" /> Collected
            </div>
            <div className="flex items-center gap-1.5 text-xs text-gray-500">
              <span className="h-2.5 w-2.5 rounded-sm bg-gray-200 inline-block" /> Waived
            </div>
          </div>
        </div>
      )}

      <div>
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Quick Actions</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {QUICK_ACTIONS.map(action => (
            <Link key={action.href} href={action.href}
              className={`flex flex-col items-center gap-2 p-4 rounded-xl border text-center text-sm font-medium transition hover:shadow-sm hover:-translate-y-0.5 ${action.color}`}>
              <span className="text-2xl">{action.icon}</span>
              <span className="text-xs leading-tight">{action.label}</span>
            </Link>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-900">Recently Updated Students</h2>
            <Link href="/dashboard/admin/students" className="text-xs text-blue-600 hover:underline">View all →</Link>
          </div>
          <div className="divide-y divide-gray-50">
            {(stats?.recentStudents?.length ?? 0) === 0 && (
              <p className="px-5 py-8 text-sm text-gray-400 text-center">No students yet</p>
            )}
            {stats?.recentStudents?.map(s => (
              <div key={s.id} className="flex items-center justify-between px-5 py-3">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 text-xs font-semibold flex-shrink-0">
                    {s.name?.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900">{s.name}</p>
                    <p className="text-xs text-gray-400">{s.login_email}</p>
                  </div>
                </div>
                <span className="text-xs text-gray-400">
                  {new Date(s.updated_at).toLocaleDateString('en-IN')}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-900">Upcoming Exams</h2>
            <Link href="/dashboard/admin/exams" className="text-xs text-blue-600 hover:underline">View all →</Link>
          </div>
          <div className="divide-y divide-gray-50">
            {(stats?.upcomingExams?.length ?? 0) === 0 && (
              <p className="px-5 py-8 text-sm text-gray-400 text-center">No upcoming exams</p>
            )}
            {stats?.upcomingExams?.map(e => (
              <div key={e.id} className="flex items-center justify-between px-5 py-3">
                <div>
                  <p className="text-sm font-medium text-gray-900">{e.name}</p>
                  <p className="text-xs text-gray-400">{e.batch_name}</p>
                </div>
                <span className="text-xs font-medium text-red-600 bg-red-50 px-2 py-1 rounded-full">
                  {new Date(e.date).toLocaleDateString('en-IN')}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {stats && stats.overdueFees.length > 0 && (
        <div className="bg-white rounded-xl border border-red-200 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-red-100 bg-red-50">
            <h2 className="text-sm font-semibold text-red-800">🚨 Overdue Fee Installments</h2>
            <div className="flex gap-2">
              <Link href="/dashboard/admin/fees/defaulters" className="text-xs text-red-700 hover:underline">Defaulters →</Link>
              <Link href="/dashboard/admin/fees" className="text-xs text-red-700 hover:underline">Manage →</Link>
            </div>
          </div>
          <div className="divide-y divide-gray-50">
            {stats.overdueFees.map((f, i) => (
              <div key={i} className="flex items-center justify-between px-5 py-3">
                <p className="text-sm font-medium text-gray-900">{f.student_name}</p>
                <div className="flex items-center gap-4">
                  <span className="text-xs text-gray-500">
                    Due: {new Date(f.due_date).toLocaleDateString('en-IN')}
                  </span>
                  <span className="text-sm font-semibold text-red-700">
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

function StatCard({ label, value, icon, color, href, alert = false }: {
  label: string; value: number; icon: string; color: string; href: string; alert?: boolean
}) {
  return (
    <Link href={href}
      className="bg-white border border-gray-200 rounded-xl p-4 hover:shadow-sm hover:-translate-y-0.5 transition flex flex-col gap-3 relative overflow-hidden">
      {alert && <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-amber-500" />}
      <div className={`h-10 w-10 rounded-lg flex items-center justify-center text-lg ${color}`}>{icon}</div>
      <div>
        <p className="text-2xl font-bold text-gray-900 tabular-nums">{value}</p>
        <p className="text-xs text-gray-500 mt-0.5">{label}</p>
      </div>
    </Link>
  )
}
