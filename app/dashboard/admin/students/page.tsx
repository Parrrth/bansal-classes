// app/dashboard/admin/students/page.tsx
'use client'

import { useEffect, useState, useMemo } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type Student = {
  id: string
  name: string
  email: string
  phone: string | null
  login_id: string | null
  is_active: boolean
  created_at: string
  batch_name?: string
}

export default function StudentsPage() {
  const [students, setStudents] = useState<Student[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterActive, setFilterActive] = useState<'all' | 'active' | 'inactive'>('all')
  const [deleting, setDeleting] = useState<string | null>(null)
  const [error, setError] = useState('')

  useEffect(() => { fetchStudents() }, [])

  async function fetchStudents() {
    setLoading(true)
    const { data, error } = await supabase
      .from('users')
      .select(`
        id, name, email, phone, login_id, is_active, created_at,
        batch_enrollments(batches(name))
      `)
      .eq('role', 'student')
      .order('name', { ascending: true })

    if (error) { setError(error.message); setLoading(false); return }

    const mapped = (data ?? []).map((s: any) => ({
      id: s.id,
      name: s.name,
      email: s.email,
      phone: s.phone,
      login_id: s.login_id,
      is_active: s.is_active ?? true,
      created_at: s.created_at,
      batch_name: s.batch_enrollments?.[0]?.batches?.name ?? null,
    }))

    setStudents(mapped)
    setLoading(false)
  }

  async function toggleActive(id: string, current: boolean) {
    await supabase.from('users').update({ is_active: !current }).eq('id', id)
    setStudents(prev => prev.map(s => s.id === id ? { ...s, is_active: !current } : s))
  }

  const filtered = useMemo(() => {
    return students.filter(s => {
      const matchSearch =
        s.name?.toLowerCase().includes(search.toLowerCase()) ||
        s.email?.toLowerCase().includes(search.toLowerCase()) ||
        s.login_id?.toLowerCase().includes(search.toLowerCase())
      const matchActive =
        filterActive === 'all' ? true :
        filterActive === 'active' ? s.is_active :
        !s.is_active
      return matchSearch && matchActive
    })
  }, [students, search, filterActive])

  return (
    <div className="space-y-5 max-w-7xl mx-auto">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Students</h1>
          <p className="text-sm text-gray-500 mt-0.5">{students.length} total students</p>
        </div>
        <Link
          href="/dashboard/admin/students/create"
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 text-white
                     text-sm font-semibold rounded-lg hover:bg-blue-800 transition
                     focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
        >
          <span>+</span> Add Student
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="search"
          placeholder="Search by name, email or login ID…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm
                     focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <div className="flex gap-1 bg-gray-100 rounded-lg p-1">
          {(['all', 'active', 'inactive'] as const).map(f => (
            <button
              key={f}
              onClick={() => setFilterActive(f)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition
                ${filterActive === f
                  ? 'bg-white shadow-sm text-gray-900'
                  : 'text-gray-500 hover:text-gray-700'}`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
          {error}
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="divide-y divide-gray-50">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-4 animate-pulse">
                <div className="h-9 w-9 rounded-full bg-gray-200 flex-shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-gray-200 rounded w-40" />
                  <div className="h-3 bg-gray-200 rounded w-56" />
                </div>
                <div className="h-6 bg-gray-200 rounded w-16" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="text-4xl mb-3">🎓</div>
            <p className="text-sm font-medium text-gray-900">No students found</p>
            <p className="text-xs text-gray-400 mt-1">
              {search ? 'Try a different search term' : 'Add your first student to get started'}
            </p>
            {!search && (
              <Link
                href="/dashboard/admin/students/create"
                className="mt-4 text-sm text-blue-600 hover:underline"
              >
                Add student →
              </Link>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    Student
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide hidden md:table-cell">
                    Login ID
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide hidden sm:table-cell">
                    Batch
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide hidden lg:table-cell">
                    Phone
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    Status
                  </th>
                  <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.map(student => (
                  <tr key={student.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-full bg-blue-100 flex items-center justify-center
                                        text-blue-700 text-sm font-semibold flex-shrink-0">
                          {student.name?.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">{student.name}</p>
                          <p className="text-xs text-gray-400">{student.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-gray-600 hidden md:table-cell">
                      <code className="text-xs bg-gray-100 px-2 py-0.5 rounded">
                        {student.login_id ?? '—'}
                      </code>
                    </td>
                    <td className="px-4 py-3.5 hidden sm:table-cell">
                      {student.batch_name ? (
                        <span className="text-xs bg-blue-50 text-blue-700 px-2 py-1 rounded-full font-medium">
                          {student.batch_name}
                        </span>
                      ) : (
                        <span className="text-xs text-gray-400">Not assigned</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-gray-600 text-xs hidden lg:table-cell">
                      {student.phone ?? '—'}
                    </td>
                    <td className="px-4 py-3.5">
                      <button
                        onClick={() => toggleActive(student.id, student.is_active)}
                        className={`text-xs px-2.5 py-1 rounded-full font-medium transition
                          ${student.is_active
                            ? 'bg-green-50 text-green-700 hover:bg-green-100'
                            : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                          }`}
                      >
                        {student.is_active ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={`/dashboard/admin/students/${student.id}/edit`}
                          className="text-xs text-blue-600 hover:underline font-medium"
                        >
                          Edit
                        </Link>
                        <Link
                          href={`/dashboard/admin/students/${student.id}/performance`}
                          className="text-xs text-gray-500 hover:underline"
                        >
                          View
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Count footer */}
      {!loading && filtered.length > 0 && (
        <p className="text-xs text-gray-400 text-right">
          Showing {filtered.length} of {students.length} students
        </p>
      )}
    </div>
  )
}