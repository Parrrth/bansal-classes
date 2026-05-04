'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type AttendanceRecord = {
  id: string
  date: string
  subject: string | null
  status: string
}

export default function StudentAttendancePage() {
  const { user } = useGlobalConfig()
  const [records, setRecords] = useState<AttendanceRecord[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      if (!user) return
      const { data } = await supabase
        .from('attendance')
        .select('id, date, subject, status')
        .eq('student_id', user.id)
        .order('date', { ascending: false })
      setRecords((data ?? []) as AttendanceRecord[])
      setLoading(false)
    }
    load()
  }, [user])

  const total = records.length
  const present = records.filter(r => r.status === 'PRESENT').length
  const percentage = total > 0 ? Math.round((present / total) * 100) : null

  const statusStyle: Record<string, string> = {
    PRESENT: 'bg-green-100 text-green-700',
    ABSENT: 'bg-red-100 text-red-700',
    LATE: 'bg-yellow-100 text-yellow-700',
  }

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-800 mb-6">My Attendance</h1>

      {!loading && total > 0 && (
        <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
            <p className="text-2xl font-bold text-gray-800">{total}</p>
            <p className="text-xs text-gray-500 mt-1">Total Classes</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
            <p className="text-2xl font-bold text-green-600">{present}</p>
            <p className="text-xs text-gray-500 mt-1">Present</p>
          </div>
          <div className={`rounded-xl border p-4 text-center ${(percentage ?? 0) >= 75 ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
            <p className={`text-2xl font-bold ${(percentage ?? 0) >= 75 ? 'text-green-700' : 'text-red-600'}`}>
              {percentage}%
            </p>
            <p className="text-xs text-gray-500 mt-1">Attendance</p>
          </div>
        </div>
      )}

      {(percentage !== null && percentage < 75) && (
        <div className="mb-4 bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700">
          ⚠️ Your attendance is below 75%. Please contact your batch coordinator.
        </div>
      )}

      {loading ? (
        <div className="space-y-2">{[...Array(6)].map((_, i) => <div key={i} className="h-10 bg-gray-100 rounded animate-pulse" />)}</div>
      ) : records.length === 0 ? (
        <p className="text-center text-gray-400 py-10">No attendance records found.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 uppercase text-xs tracking-wider">
              <tr>
                <th className="px-4 py-3 text-left">Date</th>
                <th className="px-4 py-3 text-left">Subject</th>
                <th className="px-4 py-3 text-left">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {records.map(r => (
                <tr key={r.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-gray-700">
                    {new Date(r.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </td>
                  <td className="px-4 py-3 text-gray-500">{r.subject ?? '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusStyle[r.status] ?? 'bg-gray-100 text-gray-600'}`}>
                      {r.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}