'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type Batch = { id: string; name: string | null }
type AttendanceRow = {
  id: string
  date: string
  subject: string | null
  status: string
  students: { name: string | null }[] | null
}

export default function AttendanceHistoryPage() {
  const [batches, setBatches] = useState<Batch[]>([])
  const [selectedBatch, setSelectedBatch] = useState('')
  const [fromDate, setFromDate] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 7)
    return d.toISOString().split('T')[0]
  })
  const [toDate, setToDate] = useState(() => new Date().toISOString().split('T')[0])
  const [records, setRecords] = useState<AttendanceRow[]>([])
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase
        .from('batches')
        .select('id, name')
        .eq('is_active', true)
        .order('name')
      setBatches((data ?? []) as Batch[])
    }
    load()
  }, [])

  const handleSearch = async () => {
    if (!selectedBatch) return
    setLoading(true)
    setSearched(true)

    const { data } = await supabase
      .from('attendance')
      .select(`
        id,
        date,
        subject,
        status,
        students ( name )
      `)
      .eq('batch_id', selectedBatch)
      .gte('date', fromDate)
      .lte('date', toDate)
      .order('date', { ascending: false })
      .order('status', { ascending: true })

    setRecords((data ?? []) as AttendanceRow[])
    setLoading(false)
  }

  // Group records by date
  const grouped = records.reduce<Record<string, AttendanceRow[]>>((acc, r) => {
    const key = r.date
    if (!acc[key]) acc[key] = []
    acc[key].push(r)
    return acc
  }, {})

  const dates = Object.keys(grouped).sort((a, b) => b.localeCompare(a))

  const statusStyle: Record<string, string> = {
    PRESENT: 'bg-green-100 text-green-700',
    ABSENT: 'bg-red-100 text-red-700',
    LATE: 'bg-yellow-100 text-yellow-700',
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-800 mb-6">Attendance History</h1>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Batch *</label>
            <select
              value={selectedBatch}
              onChange={e => setSelectedBatch(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="">Select batch</option>
              {batches.map(b => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">From</label>
            <input
              type="date"
              value={fromDate}
              onChange={e => setFromDate(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">To</label>
            <input
              type="date"
              value={toDate}
              onChange={e => setToDate(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <div className="flex items-end">
            <button
              onClick={handleSearch}
              disabled={!selectedBatch || loading}
              className="w-full bg-teal-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-teal-700 disabled:opacity-50 transition"
            >
              {loading ? 'Loading...' : 'Search'}
            </button>
          </div>
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-16 bg-gray-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : searched && dates.length === 0 ? (
        <p className="text-center text-gray-400 py-10">No attendance records found for this range.</p>
      ) : (
        <div className="space-y-5">
          {dates.map(date => {
            const rows = grouped[date]
            const present = rows.filter(r => r.status === 'PRESENT').length
            const absent = rows.filter(r => r.status === 'ABSENT').length
            const late = rows.filter(r => r.status === 'LATE').length
            const subject = rows[0]?.subject

            return (
              <div key={date} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                <div className="bg-gray-50 px-4 py-3 flex justify-between items-center">
                  <div>
                    <span className="font-semibold text-gray-800">
                      {new Date(date).toLocaleDateString('en-IN', {
                        weekday: 'long', day: '2-digit', month: 'short', year: 'numeric',
                      })}
                    </span>
                    {subject && (
                      <span className="ml-2 text-sm text-gray-500">· {subject}</span>
                    )}
                  </div>
                  <div className="flex gap-3 text-xs font-medium">
                    <span className="text-green-600">{present} Present</span>
                    <span className="text-red-500">{absent} Absent</span>
                    {late > 0 && <span className="text-yellow-600">{late} Late</span>}
                  </div>
                </div>
                <div className="divide-y divide-gray-100">
                  {rows.map(r => (
                    <div key={r.id} className="px-4 py-2.5 flex justify-between items-center">
                      <span className="text-sm text-gray-800">
                        {r.students?.[0]?.name ?? '—'}
                      </span>
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${statusStyle[r.status] ?? 'bg-gray-100 text-gray-600'}`}>
                        {r.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}