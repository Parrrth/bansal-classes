'use client'
// app/dashboard/admin/_page.tsx — Premium redesign: Lucide icons, no emojis

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import {
  Users, BookOpen, CreditCard, AlertTriangle, UserPlus, Upload,
  CalendarCheck, IndianRupee, FileText, Bell, ClipboardList, Inbox,
  ArrowRight, TrendingUp,
} from 'lucide-react'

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
  newEnquiries: number
}

const QUICK_ACTIONS = [
  { href: '/dashboard/admin/students/create',  label: 'Add Student',     Icon: UserPlus,       color: 'text-blue-600',   bg: 'bg-blue-50',   border: 'border-blue-100' },
  { href: '/dashboard/admin/students/import',  label: 'Import CSV',      Icon: Upload,         color: 'text-sky-600',    bg: 'bg-sky-50',    border: 'border-sky-100' },
  { href: '/dashboard/admin/batches',          label: 'Manage Batches',  Icon: BookOpen,       color: 'text-violet-600', bg: 'bg-violet-50', border: 'border-violet-100' },
  { href: '/dashboard/admin/attendance',       label: 'Take Attendance', Icon: CalendarCheck,  color: 'text-emerald-600',bg: 'bg-emerald-50',border: 'border-emerald-100' },
  { href: '/dashboard/admin/fees',             label: 'Manage Fees',     Icon: IndianRupee,    color: 'text-amber-600',  bg: 'bg-amber-50',  border: 'border-amber-100' },
  { href: '/dashboard/admin/fees/defaulters',  label: 'Fee Defaulters',  Icon: AlertTriangle,  color: 'text-red-600',    bg: 'bg-red-50',    border: 'border-red-100' },
  { href: '/dashboard/admin/exams',            label: 'Add Exam',        Icon: FileText,       color: 'text-indigo-600', bg: 'bg-indigo-50', border: 'border-indigo-100' },
  { href: '/dashboard/admin/announcements',    label: 'Post Notice',     Icon: Bell,           color: 'text-teal-600',   bg: 'bg-teal-50',   border: 'border-teal-100' },
  { href: '/dashboard/admin/enquiries',        label: 'Enquiries',       Icon: ClipboardList,  color: 'text-purple-600', bg: 'bg-purple-50', border: 'border-purple-100' },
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

        const results = await Promise.all([
          supabase.from('students').select('*', { count: 'exact', head: true }).eq('account_status', 'ACTIVE'),
          supabase.from('batches').select('*', { count: 'exact', head: true }).eq('is_active', true),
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
            .gte('paid_at', new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString()),
          supabase.from('students').select('id', { count: 'exact', head: true })
            .eq('account_status', 'ACTIVE'),
          supabase.from('fee_installments')
            .select('amount, status, paid_at')
            .in('status', ['paid', 'waived'])
            .gte('paid_at', sixMonthsAgoISO),
          supabase.from('enquiries').select('*', { count: 'exact', head: true }).eq('status', 'new'),
        ])

        const [
          { count: totalStudents },
          { count: totalBatches },
          { count: feesPendingCount },
          { count: overdueCount },
          { data: recentStudents },
          { data: upcomingExamsRaw },
          { data: overdueFeesRaw },
          { data: thisMonthFees },
          { count: defaulterCount },
          { data: monthlyFeesRaw },
          { count: newEnquiries },
        ] = results

        const totalCollectedMonth = (thisMonthFees ?? []).reduce((s: number, f: any) => s + (f.amount ?? 0), 0)

        const monthlyMap: Record<string, MonthlyCollection> = {}
        for (const f of monthlyFeesRaw ?? []) {
          if (!f.paid_at) continue
          const d = new Date(f.paid_at)
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
          const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })
          if (!monthlyMap[key]) monthlyMap[key] = { month: label, collected: 0, waived: 0 }
          if (f.status === 'paid')   monthlyMap[key].collected += f.amount ?? 0
          if (f.status === 'waived') monthlyMap[key].waived    += f.amount ?? 0
        }
        const monthlyData = Object.values(monthlyMap).sort((a, b) => a.month.localeCompare(b.month))

        setStats({
          totalStudents: totalStudents ?? 0,
          totalBatches:  totalBatches  ?? 0,
          feesPendingCount: feesPendingCount ?? 0,
          overdueCount: overdueCount ?? 0,
          defaulterCount: defaulterCount ?? 0,
          totalCollectedMonth,
          recentStudents: recentStudents ?? [],
          upcomingExams: (upcomingExamsRaw ?? []).map((e: any) => ({
            id: e.id, name: e.name, date: e.date,
            batch_name: Array.isArray(e.batches) ? e.batches[0]?.name : e.batches?.name ?? '—',
          })),
          overdueFees: (overdueFeesRaw ?? []).map((f: any) => ({
            student_name: Array.isArray(f.students) ? f.students[0]?.name : f.students?.name ?? '—',
            amount: f.amount, due_date: f.due_date,
          })),
          monthlyData,
          newEnquiries: newEnquiries ?? 0,
        })
      } catch (e: any) {
        setError(e.message ?? 'Failed to load dashboard stats')
      } finally {
        setLoading(false)
      }
    }
    loadStats()
  }, [])

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-2 border-t-transparent rounded-full animate-spin border-blue-600" />
    </div>
  )

  if (error || !stats) return (
    <div className="p-6 text-red-600 text-sm">Error loading dashboard: {error}</div>
  )

  const STAT_CARDS = [
    { label: 'Active Students',  value: stats.totalStudents,     Icon: Users,         iconColor: 'text-blue-600',   iconBg: 'bg-blue-50' },
    { label: 'Active Batches',   value: stats.totalBatches,      Icon: BookOpen,      iconColor: 'text-violet-600', iconBg: 'bg-violet-50' },
    { label: 'Fees Pending',     value: stats.feesPendingCount,  Icon: CreditCard,    iconColor: 'text-amber-600',  iconBg: 'bg-amber-50' },
    { label: 'Overdue',          value: stats.overdueCount,      Icon: AlertTriangle, iconColor: 'text-red-600',    iconBg: 'bg-red-50' },
  ]

  return (
    <div className="space-y-6 max-w-6xl">

      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900 tracking-tight">Dashboard</h1>
          <p className="text-sm text-gray-400 mt-0.5">{today}</p>
        </div>
        {stats.totalCollectedMonth > 0 && (
          <div className="hidden sm:flex items-center gap-1.5 text-emerald-700 bg-emerald-50 border border-emerald-100 px-3 py-1.5 rounded-lg text-sm font-medium">
            <TrendingUp size={14} strokeWidth={2} />
            <span>₹{stats.totalCollectedMonth.toLocaleString('en-IN')} collected this month</span>
          </div>
        )}
      </div>

      {/* Enquiry alert banner */}
      {stats.newEnquiries > 0 && (
        <Link
          href="/dashboard/admin/enquiries"
          className="flex items-center justify-between gap-3 px-5 py-4 bg-violet-50 border border-violet-200 rounded-xl hover:bg-violet-100 transition group"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-violet-100 flex items-center justify-center flex-shrink-0">
              <Inbox size={18} className="text-violet-600" strokeWidth={1.75} />
            </div>
            <div>
              <p className="text-sm font-semibold text-violet-900">
                {stats.newEnquiries} new admission {stats.newEnquiries === 1 ? 'enquiry' : 'enquiries'} waiting
              </p>
              <p className="text-xs text-violet-500 mt-0.5">Review and follow up</p>
            </div>
          </div>
          <ArrowRight size={16} className="text-violet-400 group-hover:translate-x-1 transition-transform" />
        </Link>
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {STAT_CARDS.map(card => (
          <div key={card.label} className="bg-white rounded-xl border border-gray-200 p-4 hover:shadow-sm transition">
            <div className={`inline-flex p-2 rounded-lg ${card.iconBg}`}>
              <card.Icon size={18} strokeWidth={1.75} className={card.iconColor} />
            </div>
            <p className="mt-3 text-2xl font-bold text-gray-900 tracking-tight">{card.value}</p>
            <p className="text-xs text-gray-400 mt-0.5 font-medium">{card.label}</p>
          </div>
        ))}
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3">Quick Actions</h2>
        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-2.5">
          {QUICK_ACTIONS.map(action => (
            <Link
              key={action.href}
              href={action.href}
              className={`flex flex-col items-center justify-center gap-2 p-4 rounded-xl border text-center hover:shadow-sm transition-all hover:-translate-y-0.5 ${action.bg} ${action.border}`}
            >
              <action.Icon size={20} strokeWidth={1.75} className={action.color} />
              <span className={`text-xs font-medium leading-tight ${action.color}`}>{action.label}</span>
            </Link>
          ))}
        </div>
      </div>

      {/* Recent students + Upcoming exams */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-gray-100 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-800">Recent Students</h2>
            <Link href="/dashboard/admin/students" className="text-xs text-blue-600 hover:underline font-medium flex items-center gap-0.5">
              View all <ArrowRight size={11} strokeWidth={2} className="inline" />
            </Link>
          </div>
          <div className="divide-y divide-gray-50">
            {stats.recentStudents.length === 0 ? (
              <p className="px-5 py-4 text-sm text-gray-400">No students yet</p>
            ) : stats.recentStudents.map(s => (
              <div key={s.id} className="px-5 py-3 flex items-center gap-3">
                <div className="h-8 w-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 text-xs font-semibold flex-shrink-0">
                  {s.name?.charAt(0)?.toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">{s.name}</p>
                  <p className="text-xs text-gray-400 truncate">{s.login_email}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-gray-100 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-800">Upcoming Exams</h2>
            <Link href="/dashboard/admin/exams" className="text-xs text-blue-600 hover:underline font-medium flex items-center gap-0.5">
              View all <ArrowRight size={11} strokeWidth={2} className="inline" />
            </Link>
          </div>
          <div className="divide-y divide-gray-50">
            {stats.upcomingExams.length === 0 ? (
              <p className="px-5 py-4 text-sm text-gray-400">No upcoming exams</p>
            ) : stats.upcomingExams.map(e => (
              <div key={e.id} className="px-5 py-3 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-900">{e.name}</p>
                  <p className="text-xs text-gray-400">{e.batch_name}</p>
                </div>
                <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-full">
                  {new Date(e.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Overdue fees */}
      {stats.overdueFees.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-gray-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle size={15} strokeWidth={2} className="text-red-500" />
              <h2 className="text-sm font-semibold text-gray-800">Overdue Fees</h2>
            </div>
            <Link href="/dashboard/admin/fees/defaulters" className="text-xs text-blue-600 hover:underline font-medium">View all defaulters</Link>
          </div>
          <div className="divide-y divide-gray-50">
            {stats.overdueFees.map((f, i) => (
              <div key={i} className="px-5 py-3 flex items-center justify-between">
                <p className="text-sm text-gray-800 font-medium">{f.student_name}</p>
                <div className="text-right">
                  <p className="text-sm font-semibold text-red-600">₹{f.amount?.toLocaleString('en-IN')}</p>
                  <p className="text-xs text-gray-400">Due: {new Date(f.due_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
