'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type Student = { id: string; name: string | null }
type ExamInfo = { id: string; title: string; total_marks: number | null; batch_id: string | null }
type MarksMap = Record<string, string>

export default function EnterMarksPage() {
  const { examId } = useParams<{ examId: string }>()
  const router = useRouter()

  const [exam, setExam] = useState<ExamInfo | null>(null)
  const [students, setStudents] = useState<Student[]>([])
  const [marks, setMarks] = useState<MarksMap>({})
  const [remarks, setRemarks] = useState<MarksMap>({})
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      const { data: examData } = await supabase
        .from('exams')
        .select('id, title, total_marks, batch_id')
        .eq('id', examId)
        .single()

      if (!examData) { setLoading(false); return }
      setExam(examData as ExamInfo)

      const [studentRes, existingMarksRes] = await Promise.all([
        supabase.from('students').select('id, name').eq('batch_id', examData.batch_id).eq('is_active', true).order('name'),
        supabase.from('exam_results').select('student_id, marks_obtained, remarks').eq('exam_id', examId),
      ])

      const rows = (studentRes.data ?? []) as Student[]
      setStudents(rows)

      const marksInit: MarksMap = {}
      const remarksInit: MarksMap = {}
      rows.forEach(s => { marksInit[s.id] = ''; remarksInit[s.id] = '' })

      ;(existingMarksRes.data ?? []).forEach((r: { student_id: string; marks_obtained: number | null; remarks: string | null }) => {
        marksInit[r.student_id] = r.marks_obtained?.toString() ?? ''
        remarksInit[r.student_id] = r.remarks ?? ''
      })

      setMarks(marksInit)
      setRemarks(remarksInit)
      setLoading(false)
    }
    load()
  }, [examId])

  const handleSave = async () => {
    setSaving(true); setMessage('')

    const upsertData = students.map(s => ({
      exam_id: examId,
      student_id: s.id,
      marks_obtained: marks[s.id] !== '' ? Number(marks[s.id]) : null,
      remarks: remarks[s.id].trim() || null,
    }))

    const { error } = await supabase
      .from('exam_results')
      .upsert(upsertData, { onConflict: 'exam_id,student_id' })

    setSaving(false)
    if (error) { setMessage(error.message); return }
    setMessage('Marks saved successfully!')
  }

  if (loading) {
    return <div className="p-6 max-w-3xl mx-auto space-y-3">{[...Array(5)].map((_, i) => <div key={i} className="h-10 bg-gray-100 rounded-lg animate-pulse" />)}</div>
  }

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <button onClick={() => router.push('/dashboard/admin/exams')} className="text-sm text-gray-400 hover:text-gray-600 mb-4 block">← Back to Exams</button>

      <h1 className="text-2xl font-bold text-gray-800 mb-1">{exam?.title ?? 'Enter Marks'}</h1>
      {exam?.total_marks && <p className="text-sm text-gray-500 mb-6">Total Marks: {exam.total_marks}</p>}

      {message && (
        <p className={`mb-4 text-sm px-4 py-2 rounded-lg ${message.includes('success') ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'}`}>
          {message}
        </p>
      )}

      {students.length === 0 ? (
        <p className="text-center text-gray-400 py-10">No active students in this batch.</p>
      ) : (
        <>
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden mb-4">
            <div className="bg-gray-50 px-4 py-3 grid grid-cols-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">
              <span>Student</span>
              <span>Marks Obtained</span>
              <span>Remarks</span>
            </div>
            <ul className="divide-y divide-gray-100">
              {students.map(s => (
                <li key={s.id} className="px-4 py-3 grid grid-cols-3 gap-3 items-center">
                  <span className="text-sm font-medium text-gray-800">{s.name ?? '—'}</span>
                  <input
                    type="number"
                    value={marks[s.id] ?? ''}
                    onChange={e => setMarks(prev => ({ ...prev, [s.id]: e.target.value }))}
                    placeholder={`/ ${exam?.total_marks ?? '?'}`}
                    min="0"
                    max={exam?.total_marks ?? undefined}
                    className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 w-full"
                  />
                  <input
                    type="text"
                    value={remarks[s.id] ?? ''}
                    onChange={e => setRemarks(prev => ({ ...prev, [s.id]: e.target.value }))}
                    placeholder="Optional"
                    className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 w-full"
                  />
                </li>
              ))}
            </ul>
          </div>

          <button onClick={handleSave} disabled={saving}
            className="bg-teal-600 text-white px-6 py-2.5 rounded-lg font-medium hover:bg-teal-700 disabled:opacity-50 transition">
            {saving ? 'Saving...' : 'Save All Marks'}
          </button>
        </>
      )}
    </div>
  )
}