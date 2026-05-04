'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type StudentRow = {
  id: string
  name: string | null
  student_code: string | null
  batch_id: string | null
  is_active: boolean
  batches: { name: string | null }[] | null
}

export default function AdminStudentsPage() {
  const [students, setStudents] = useState<StudentRow[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')

  const load = async () => {
    setLoading(true)

    const { data, error } = await supabase
      .from('students')
      .select(`
        id,
        name,
        student_code,
        batch_id,
        is_active,
        batches (
          name
        )
      `)
      .order('name', { ascending: true })

    if (error) {
      setMessage(error.message)
      setStudents([])
      setLoading(false)
      return
    }

    setStudents((data ?? []) as StudentRow[])
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  const filtered = students.filter((s) => {
    const q = search.toLowerCase()
    return (
      (s.name ?? '').toLowerCase().includes(q) ||
      (s.student_code ?? '').toLowerCase().includes(q)
    )
  })

  const toggleActive = async (student: StudentRow) => {
    const { error } = await supabase
      .from('students')
      .update({ is_active: !student.is_active })
      .eq('id', student.id)

    if (error) {
      setMessage(error.message)
      return
    }

    await load()
  }

  const getBatchName = (student: StudentRow) => {
    if (!student.batches || student.batches.length === 0) return '—'
    return student.batches[0]?.name ?? '—'
  }

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-800">Students</h1>
        <Link
          href="/dashboard/admin/students/create"
          className="bg-teal-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-teal-700 transition"
        >
          + Add Student
        </Link>
      </div>

      {message && (
        <p className="mb-4 text-sm text-red-600">{message}</p>
      )}

      <input
        type="text"
        placeholder="Search by name or student code..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full mb-4 px-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
      />

      {loading ? (
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-12 bg-gray-100 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <p className="text-center text-gray-400 py-16">No students found.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 uppercase text-xs tracking-wider">
              <tr>
                <th className="px-4 py-3 text-left">Name</th>
                <th className="px-4 py-3 text-left">Code</th>
                <th className="px-4 py-3 text-left">Batch</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-left">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {filtered.map((student) => (
                <tr key={student.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-800">
                    {student.name ?? '—'}
                  </td>

                  <td className="px-4 py-3 text-gray-500">
                    {student.student_code ?? '—'}
                  </td>

                  <td className="px-4 py-3 text-gray-500">
                    {getBatchName(student)}
                  </td>

                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        student.is_active
                          ? 'bg-green-100 text-green-700'
                          : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {student.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>

                  <td className="px-4 py-3">
                    <div className="flex gap-3">
                      <Link
                        href={`/dashboard/admin/students/${student.id}/edit`}
                        className="text-teal-600 hover:underline"
                      >
                        Edit
                      </Link>

                      <button
                        onClick={() => toggleActive(student)}
                        className="text-gray-500 hover:text-gray-700"
                      >
                        {student.is_active ? 'Deactivate' : 'Activate'}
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
  )
}