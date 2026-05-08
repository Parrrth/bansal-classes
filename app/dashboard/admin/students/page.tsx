// app/dashboard/admin/students/page.tsx
'use client'

import { useEffect, useState, useMemo } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type Student = {
  id: string
  name: string | null
  student_code: string | null
  class_level: string | null
  stream: string | null
  phone: string | null
  parent_phone: string | null
  account_status: string | null
  is_login_enabled: boolean | null
  batch_id: string | null
  batch_name?: string | null
  created_at: string
}

const STATUS_COLORS: Record<string, string> = {
  ACTIVE: 'bg-green-50 text-green-700 border-green-100',
  SUSPENDED: 'bg-red-50 text-red-700 border-red-100',
  LEFT: 'bg-gray-100 text-gray-500 border-gray-200',
}

export default function StudentsListPage() {
  const [students, setStudents] = useState<Student[]>([])
  const [batches, setBatches] = useState<{ id: string; name: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterBatch, setFilterBatch] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [deleting, setDeleting] = useState<string | null>(null)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  useEffect(() => {
    async function init() {
      // Wait for a confirmed authenticated session before querying.
      // On Vercel the browser client may not have hydrated cookies yet
      // causing the query to run as anon and return 0 rows due to RLS.
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        setLoading(false)
        return
      }
      loadData()
    }
    init()
  }, [])

  async function loadData() {
    setLoading(true)
    const [{ data: batchData }, { data: studentData }] = await Promise.all([
      supabase.from('batches').select('id, name').order('name'),
      supabase
        .from('students')
        .select(`
          id, name, student_code, class_level, stream,
          phone, parent_phone, account_status,
          is_login_enabled, batch_id, created_at,
          batches(name)
        `)
        .order('name'),
    ])
    setBatches(batchData ?? [])
    setStudents(
      (studentData ?? []).map((s: any) => ({
        ...s,
        batch_name: s.batches?.name ?? null,
      }))
    )
    setLoading(false)
  }

  async function handleDelete(id: string, name: string | null) {
    if (!confirm(`Delete student "${name ?? 'this student'}"? This cannot be undone.`)) return
    setDeleting(id)
    const { error } = await supabase.from('students').delete().eq('id', id)
    if (error) {
      setMessage({ type: 'error', text: `Delete failed: ${error.message}` })
    } else {
      setMessage({ type: 'success', text: `"${name}" removed.` })
      setStudents(prev => prev.filter(s => s.id !== id))
    }
    setDeleting(null)
    setTimeout(() => setMessage(null), 4000)
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return students.filter(s => {
      const matchSearch = !q || [s.name, s.student_code, s.class_level, s.stream, s.phone, s.batch_name]
        .some(v => v?.toLowerCase().includes(q))
      const matchBatch = !filterBatch || s.batch_id === filterBatch
      const matchStatus = !filterStatus || s.account_status === filterStatus
      return matchSearch && matchBatch && matchStatus
    })
  }, [students, search, filterBatch, filterStatus])

  return (
    <div className="space-y-5 max-w-7xl mx-auto">

      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Students</h1>
          <p className="text-sm text-gray-500 mt-0.5">{filtered.length} student{filtered.length !== 1 ? 's' : ''} shown</p>
        </div>
        <Link
          href="/dashboard/admin/students/create"
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 text-white
                     text-sm font-semibold rounded-lg hover:bg-blue-800 transition"
        >
          + Add Student
        </Link>
      </div>

      {/* Message */}
      {message && (
        <div className={`px-4 py-3 rounded-lg text-sm border ${
          message.type === 'success'
            ? 'bg-green-50 text-green-700 border-green-100'
            : 'bg-red-50 text-red-700 border-red-100'
        }`}>
          {message.text}
        </div>
      )}

      {/* Filters */}
      <div className="bg-white border border-gray-200 rounded-xl p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            placeholder="Search name, code, class, phone…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm
                       focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <select
            value={filterBatch}
            onChange={e => setFilterBatch(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm
                       focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Batches</option>
            {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <select
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm
                       focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="LEFT">Left</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="space-y-0 divide-y divide-gray-50">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-4 animate-pulse">
                <div className="h-9 w-9 rounded-full bg-gray-200 flex-shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3.5 bg-gray-200 rounded w-40" />
                  <div className="h-3 bg-gray-100 rounded w-24" />
                </div>
                <div className="h-6 w-16 bg-gray-100 rounded-full" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-gray-400">
            <span className="text-4xl mb-3">🎓</span>
            <p className="text-sm font-medium text-gray-500">No students found</p>
            <p className="text-xs mt-1">Try clearing filters or add a new student</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">#</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Student</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Code</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Class / Stream</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Batch</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Phone</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Login</th>
                  <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.map((s, i) => (
                  <tr key={s.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-5 py-3.5 text-sm text-gray-400">{i + 1}</td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-blue-100 text-blue-700
                                        flex items-center justify-center text-xs font-semibold flex-shrink-0">
                          {s.name?.charAt(0).toUpperCase() ?? '?'}
                        </div>
                        <div>
                          <p className="text-sm font-medium text-gray-900">{s.name ?? '—'}</p>
                          <p className="text-xs text-gray-400">
                            Added {new Date(s.created_at).toLocaleDateString('en-IN')}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-sm text-gray-600 font-mono">{s.student_code ?? '—'}</td>
                    <td className="px-5 py-3.5 text-sm text-gray-600">
                      {s.class_level ?? '—'}{s.stream ? ` / ${s.stream}` : ''}
                    </td>
                    <td className="px-5 py-3.5 text-sm text-gray-600">{s.batch_name ?? '—'}</td>
                    <td className="px-5 py-3.5 text-sm text-gray-600">{s.phone ?? '—'}</td>
                    <td className="px-5 py-3.5">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full
                                        text-xs font-medium border
                                        ${STATUS_COLORS[s.account_status ?? 'ACTIVE'] ?? STATUS_COLORS.ACTIVE}`}>
                        {s.account_status ?? 'ACTIVE'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className={`inline-block h-2 w-2 rounded-full ${s.is_login_enabled ? 'bg-green-500' : 'bg-gray-300'}`} />
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-3">
                        <Link
                          href={`/dashboard/admin/students/${s.id}/edit`}
                          className="text-xs text-blue-600 hover:underline font-medium"
                        >
                          Edit
                        </Link>
                        <Link
                          href={`/dashboard/admin/students/${s.id}/performance`}
                          className="text-xs text-purple-600 hover:underline font-medium"
                        >
                          Performance
                        </Link>
                        <button
                          onClick={() => handleDelete(s.id, s.name)}
                          disabled={deleting === s.id}
                          className="text-xs text-red-500 hover:underline font-medium
                                     disabled:opacity-50"
                        >
                          {deleting === s.id ? '…' : 'Delete'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
