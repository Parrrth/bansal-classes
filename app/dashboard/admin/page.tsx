'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type Stats = {
  totalStudents: number
  activeStudents: number
  totalBatches: number
  feesCollectedThisMonth: number
  feesPendingCount: number
  todayPresent: number
  todayAbsent: number
}

export default function AdminDashboardPage() {
  const { config, user } = useGlobalConfig()
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      const today = new Date().toISOString().split('T')[0]
      const firstOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
        .toISOString().split('T')[0]

      const [students, batches, feesCollected, feesPending, attToday] = await Promise.all([
        supabase.from('students').select('id, is_active'),
        supabase.from('batches').select('id').eq('is_active', true),
        supabase.from('fee_installments').select('amount').eq('status', 'PAID').gte('paid_at', firstOfMonth),
        supabase.from('fee_installments').select('id').eq('status', 'UNPAID'),
        supabase.from('attendance').select('status').eq('date', today),
      ])

      const totalStudents = students.data?.length ?? 0
      const activeStudents = students.data?.filter(s => s.is_active).length ?? 0
      const totalBatches = batches.data?.length ?? 0
      const feesCollectedThisMonth = feesCollected.data?.reduce((sum, r) => sum + (Number(r.amount) || 0), 0) ?? 0
      const feesPendingCount = feesPending.data?.length ?? 0
      const todayPresent = attToday.data?.filter(r => r.status === 'PRESENT').length ?? 0
      const todayAbsent = attToday.data?.filter(r => r.status === 'ABSENT').length ?? 0

      setStats({ totalStudents, activeStudents, totalBatches, feesCollectedThisMonth, feesPendingCount, todayPresent, todayAbsent })
      setLoading(false)
    }
    load()
  }, [])

  const cards = stats ? [
    { label: 'Total Students', value: stats.totalStudents, sub: `${stats.activeStudents} active`, color: 'bg-teal-50 text-teal-700' },
    { label: 'Active Batches', value: stats.totalBatches, sub: 'currently running', color: 'bg-blue-50 text-blue-700' },
    { label: 'Fees Collected', value: `₹${stats.feesCollectedThisMonth.toLocaleString('en-IN')}`, sub: 'this month', color: 'bg-green-50 text-green-700' },
    { label: 'Fees Pending', value: stats.feesPendingCount, sub: 'installments unpaid', color: 'bg-red-50 text-red-700' },
    { label: "Today's Attendance", value: stats.todayPresent, sub: `${stats.todayAbsent} absent`, color: 'bg-yellow-50 text-yellow-700' },
  ] : []

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-800">
          Welcome, {user?.name ?? 'Admin'} 👋
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          {config?.name} · {config?.academic_year}
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-24 bg-gray-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {cards.map(c => (
            <div key={c.label} className={`rounded-xl p-4 ${c.color}`}>
              <p className="text-xs font-semibold uppercase tracking-wider opacity-70">{c.label}</p>
              <p className="text-3xl font-bold mt-1">{c.value}</p>
              <p className="text-xs mt-1 opacity-60">{c.sub}</p>
            </div>
          ))}
        </div>
      )}

      {/* Quick links */}
      <div className="mt-8 grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: '+ Add Student', href: '/dashboard/admin/students' },
          { label: '+ Save Attendance', href: '/dashboard/admin/attendance' },
          { label: '+ Add Fee', href: '/dashboard/admin/fees' },
          { label: '+ Announcement', href: '/dashboard/admin/announcements' },
        ].map(l => (
          <a
            key={l.href}
            href={l.href}
            className="bg-white border border-gray-200 rounded-xl px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50 text-center transition"
          >
            {l.label}
          </a>
        ))}
      </div>
    </div>
  )
}