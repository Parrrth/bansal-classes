// app/dashboard/admin/_page.tsx
// Client component — admin dashboard with Lucide icons, zero-count CTAs, no emojis.
'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  GraduationCap, Layers, IndianRupee, ClipboardList,
  AlertTriangle, UserPlus, BookOpen, CheckSquare,
  Wallet, ShieldAlert, FileText, Bell,
  TrendingUp, ArrowRight, Users, BarChart2,
} from 'lucide-react'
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
  { href: '/dashboard/admin/students/create',  label: 'Add Student',      Icon: UserPlus,     color: 'bg-blue-50   text-blue-700   border-blue-100' },
  { href: '/dashboard/admin/batches',          label: 'Manage Batches',   Icon: Layers,       color: 'bg-purple-50 text-purple-700 border-purple-100' },
  { href: '/dashboard/admin/attendance',       label: 'Take Attendance',  Icon: CheckSquare,  color: 'bg-green-50  text-green-700  border-green-100' },
  { href: '/dashboard/admin/fees',             label: 'Manage Fees',      Icon: Wallet,       color: 'bg-amber-50  text-amber-700  border-amber-100' },
  { href: '/dashboard/admin/fees/defaulters',  label: 'Fee Defaulters',   Icon: ShieldAlert,  color: 'bg-red-50    text-red-700    border-red-100' },
  { href: '/dashboard/admin/exams',            label: 'Add Exam',         Icon: FileText,     color: 'bg-indigo-50 text-indigo-700 border-indigo-100' },
  { href: '/dashboard/admin/announcements',    label: 'Post Notice',      Icon: Bell,         color: 'bg-teal-50   text-teal-700   border-teal-100' },
]

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  })
  const todayISO = new Date().toISOString().split('T')[0]

  useEffect(() => {
    async function loadStats() {
      const sixMonthsAgo = new Date()
      sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5)
      sixMonthsAgo.setDate(1)
      const sixMonthsAgoISO = sixMonthsAgo.toISOString().split('T')[0]

      const [
        { count: totalStudents },
        { count: totalBatches },
        { count: feesPendingCount },
        { count: overdueCount },
        { data: recentStudents },
        { data: upcomingExams },
        { data: overdueFeesRaw },
        { data: paidFeesRaw },
      ] = await Promise.all([
        supabase.from('students').select('*', { count: 'exact', head: true }).eq('account_status', 'ACTIVE'),
        supabase.from('batches').select('*', { count: 'exact', head: true }).eq('is_active', true),
        supabase.from('fee_installments').select('*', { count: 'exact', head: true })
          .not('status', 'in', '("paid","waived")'),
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

      const monthMap: Record<string, MonthlyCollection> = {}
      ;(paidFeesRaw ?? []).forEach((f: any) => {
        if (!f.paid_at) return
        const d = new Date(f.paid_at)
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
        const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })
        if (!monthMap[key]) monthMap[key] = { month: label, collected: 0, waived: 0 }
        if (f.status === 'paid')   monthMap[key].collected += Number(f.amount)
        if (f.status === 'waived') monthMap[key].waived    += Number(f.amount)
      })
      const monthlyData = Object.entries(monthMap)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([, v]) => v)

      const overdueGrouped: Record<string, number> = {}
      ;(overdueFeesRaw ?? []).forEach((f: any) => {
        const sid = typeof f.students === 'object' && !Array.isArray(f.students)
          ? (f as any).student_id ?? 'x'
          : 'x'
        overdueGrouped[sid] = (overdueGrouped[sid] ?? 0) + 1
      })
      const defaulterCount = Object.values(overdueGrouped).filter(c => c >= 2).length

      const thisMonthKey = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`
      const totalCollectedMonth = monthMap[thisMonthKey]?.collected ?? 0

      setStats({
        totalStudents:      totalStudents ?? 0,
        totalBatches:       totalBatches ?? 0,
        feesPendingCount:   feesPendingCount ?? 0,
        overdueCount:       overdueCount ?? 0,
        defaulterCount,
        totalCollectedMonth,
        recentStudents:     (recentStudents ?? []) as any,
        upcomingExams: (upcomingExams ?? []).map((e: any) => ({
          id: e.id, name: e.name, date: e.date,
          batch_name: Array.isArray(e.batches) ? (e.batches[0]?.name ?? '—') : (e.batches?.name ?? '—'),
        })),
        overdueFees: (overdueFeesRaw ?? []).map((f: any) => ({
          student_name: Array.isArray(f.students) ? (f.students[0]?.name ?? '—') : (f.students?.name ?? '—'),
          amount: f.amount,
          due_date: f.due_date,
        })),
        monthlyData,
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
          {[...Array(4)].map((_, i) => <div key={i} className="h-28 bg-gray-200 rounded-xl" />)}
        </div>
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

      {/* Overdue alert banner */}
      {stats && stats.overdueCount > 0 && (
        <div className="flex items-center justify-between bg-red-50 border border-red-200 rounded-xl px-5 py-4">
          <div className="flex items-center gap-3">
            <AlertTriangle size={18} className="text-red-600 flex-shrink-0" />
            <div>
              <p className="text-sm font-semibold text-red-800">
                {stats.overdueCount} overdue fee installment{stats.overdueCount > 1 ? 's' : ''}
                {stats.defaulterCount > 0 && (
                  <span className="ml-2 text-xs font-normal text-red-600">
                    ({stats.defaulterCount} student{stats.defaulterCount > 1 ? 's' : ''} defaulting)
                  </span>
                )}
              </p>
              <p className="text-xs text-red-500 mt-0.5">Due dates have passed — action required</p>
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

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Active Students"
          value={stats?.totalStudents ?? 0}
          Icon={GraduationCap}
          color="bg-blue-50 text-blue-700"
          href="/dashboard/admin/students"
          emptyLabel="No students yet"
          emptyCta="Add your first student →"
          alert={false}
        />
        <StatCard
          label="Active Batches"
          value={stats?.totalBatches ?? 0}
          Icon={Layers}
          color="bg-purple-50 text-purple-700"
          href="/dashboard/admin/batches"
          emptyLabel="No batches yet"
          emptyCta="Create a batch →"
          alert={false}
        />
        <StatCard
          label="Fees Pending"
          value={stats?.feesPendingCount ?? 0}
          Icon={IndianRupee}
          color="bg-amber-50 text-amber-700"
          href="/dashboard/admin/fees"
          emptyLabel="All fees paid"
          emptyCta="View fee records →"
          alert={(stats?.feesPendingCount ?? 0) > 0}
        />
        <StatCard
          label="Upcoming Exams"
          value={stats?.upcomingExams?.length ?? 0}
          Icon={ClipboardList}
          color="bg-indigo-50 text-indigo-700"
          href="/dashboard/admin/exams"
          emptyLabel="No upcoming exams"
          emptyCta="Schedule an exam →"
          alert={false}
        />
      </div>

      {/* Monthly fee chart */}
      {stats && stats.monthlyData.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <BarChart2 size={16} className="text-emerald-600" />
              <div>
                <h2 className="text-sm font-semibold text-gray-900">Monthly Fee Collection</h2>
                <p className="text-xs text-gray-400">Last 6 months</p>
              </div>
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
              const total = m.collected + m.waived
              const collectedPct = total > 0 ? (m.collected / maxMonthly) * 100 : 0
              const waivedPct    = total > 0 ? (m.waived    / maxMonthly) * 100 : 0
              const isLast = i === stats.monthlyData.length - 1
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

      {/* Monthly chart empty state */}
      {stats && stats.monthlyData.length === 0 && (
        <div className="bg-white border border-gray-200 rounded-xl p-8 flex flex-col items-center gap-3 text-center">
          <div className="h-12 w-12 rounded-2xl bg-gray-100 flex items-center justify-center">
            <TrendingUp size={22} className="text-gray-300" strokeWidth={1.5} />
          </div>
          <div>
            <p className="text-sm font-semibold text-gray-600">No fee collection data yet</p>
            <p className="text-xs text-gray-400 mt-0.5 max-w-xs">
              Once fee payments are recorded, your 6-month collection chart will appear here.
            </p>
          </div>
          <Link href="/dashboard/admin/fees"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-700 border border-indigo-200 px-4 py-2 rounded-lg hover:bg-indigo-50 transition">
            Set up fee records <ArrowRight size={12} />
          </Link>
        </div>
      )}

      {/* Quick Actions */}
      <div>
        <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3">Quick Actions</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
          {QUICK_ACTIONS.map(({ href, label, Icon, color }) => (
            <Link key={href} href={href}
              className={`flex flex-col items-center gap-2 p-4 rounded-xl border text-center font-medium transition hover:shadow-sm hover:-translate-y-0.5 ${color}`}>
              <Icon size={20} strokeWidth={1.8} />
              <span className="text-xs leading-tight">{label}</span>
            </Link>
          ))}
        </div>
      </div>

      {/* Bottom tables */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Recent students */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <Users size={14} className="text-gray-500" />
              <h2 className="text-sm font-semibold text-gray-900">Recently Updated Students</h2>
            </div>
            <Link href="/dashboard/admin/students" className="text-xs text-blue-600 hover:underline">View all →</Link>
          </div>
          {stats?.recentStudents?.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 gap-3 text-center">
              <div className="h-10 w-10 rounded-xl bg-gray-100 flex items-center justify-center">
                <GraduationCap size={20} className="text-gray-300" strokeWidth={1.5} />
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-600">No students enrolled yet</p>
                <p className="text-xs text-gray-400 mt-0.5">Your enrolled students will appear here.</p>
              </div>
              <Link href="/dashboard/admin/students/create"
                className="text-xs font-medium text-blue-700 border border-blue-200 px-4 py-2 rounded-lg hover:bg-blue-50 transition">
                Add first student →
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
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
          )}
        </div>

        {/* Upcoming exams */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <ClipboardList size={14} className="text-gray-500" />
              <h2 className="text-sm font-semibold text-gray-900">Upcoming Exams</h2>
            </div>
            <Link href="/dashboard/admin/exams" className="text-xs text-blue-600 hover:underline">View all →</Link>
          </div>
          {stats?.upcomingExams?.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 gap-3 text-center">
              <div className="h-10 w-10 rounded-xl bg-gray-100 flex items-center justify-center">
                <FileText size={20} className="text-gray-300" strokeWidth={1.5} />
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-600">No exams scheduled</p>
                <p className="text-xs text-gray-400 mt-0.5">Upcoming exams will appear here once added.</p>
              </div>
              <Link href="/dashboard/admin/exams"
                className="text-xs font-medium text-indigo-700 border border-indigo-200 px-4 py-2 rounded-lg hover:bg-indigo-50 transition">
                Schedule an exam →
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {stats?.upcomingExams?.map(e => (
                <div key={e.id} className="flex items-center justify-between px-5 py-3">
                  <div>
                    <p className="text-sm font-medium text-gray-900">{e.name}</p>
                    <p className="text-xs text-gray-400">{e.batch_name}</p>
                  </div>
                  <span className="text-xs font-medium text-indigo-700 bg-indigo-50 px-2 py-1 rounded-full">
                    {new Date(e.date).toLocaleDateString('en-IN')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Overdue fee list */}
      {stats && stats.overdueFees.length > 0 && (
        <div className="bg-white rounded-xl border border-red-200 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-red-100 bg-red-50">
            <div className="flex items-center gap-2">
              <AlertTriangle size={14} className="text-red-600" />
              <h2 className="text-sm font-semibold text-red-800">Overdue Fee Installments</h2>
            </div>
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

function StatCard({
  label, value, Icon, color, href, alert = false, emptyLabel, emptyCta,
}: {
  label: string
  value: number
  Icon: React.ElementType
  color: string
  href: string
  alert?: boolean
  emptyLabel: string
  emptyCta: string
}) {
  const isEmpty = value === 0
  return (
    <Link href={href}
      className="bg-white border border-gray-200 rounded-xl p-4 hover:shadow-sm hover:-translate-y-0.5 transition flex flex-col gap-3 relative overflow-hidden group">
      {alert && !isEmpty && <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-amber-500" />}
      <div className={`h-10 w-10 rounded-lg flex items-center justify-center ${color}`}>
        <Icon size={18} strokeWidth={1.8} />
      </div>
      {isEmpty ? (
        <div className="flex flex-col gap-1">
          <p className="text-sm font-semibold text-gray-400">{emptyLabel}</p>
          <p className="text-xs text-gray-400 group-hover:text-blue-600 transition flex items-center gap-0.5">
            {emptyCta} <ArrowRight size={11} />
          </p>
        </div>
      ) : (
        <div>
          <p className="text-2xl font-bold text-gray-900 tabular-nums">{value}</p>
          <p className="text-xs text-gray-500 mt-0.5">{label}</p>
        </div>
      )}
    </Link>
  )
}
