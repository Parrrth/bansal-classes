// app/dashboard/student/exams/page.tsx
'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type ExamGroup = {
  exam_id: string
  exam_name: string
  exam_date: string | null
  batch_name: string | null
  subjects: {
    subject_id: string
    subject_name: string
    marks_obtained: number | null
    max_marks: number
  }[]
  total_obtained: number
  total_max: number
  percentage: number
}

export default function StudentExamsPage() {
  const [exams, setExams] = useState<ExamGroup[]>([])
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState<string | null>(null)

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { setLoading(false); return }

      const { data: studentData } = await supabase
        .from('students')
        .select('id')
        .eq('auth_user_id', user.id)
        .single()

      if (!studentData) { setLoading(false); return }

      // ✅ CORRECT path: marks → exams (name, date, batch → batches.name)
      //                  marks → subjects (name)
      const { data: marksData } = await supabase
        .from('marks')
        .select(`
          marks_obtained,
          subject_id,
          exam_id,
          subjects ( name ),
          exams (
            id, name, date,
            batches ( name )
          )
        `)
        .eq('student_id', studentData.id)

      if (!marksData || marksData.length === 0) { setLoading(false); return }

      // Collect all unique exam_ids to fetch max_marks from exam_subjects
      const examIds = [...new Set((marksData as any[]).map(r => r.exam_id))]

      // ✅ Fetch max_marks: exam_subjects keyed by (exam_id, subject_id)
      const { data: examSubjectsData } = await supabase
        .from('exam_subjects')
        .select('exam_id, subject_id, max_marks')
        .in('exam_id', examIds)

      // Build lookup map: examId+subjectId → max_marks
      const maxMap: Record<string, number> = {}
      for (const es of examSubjectsData ?? []) {
        maxMap[`${es.exam_id}__${es.subject_id}`] = Number(es.max_marks)
      }

      // Group marks by exam
      const examMap: Record<string, ExamGroup> = {}
      for (const row of marksData as any[]) {
        const exam = row.exams
        if (!exam) continue
        const eid = exam.id

        if (!examMap[eid]) {
          examMap[eid] = {
            exam_id: eid,
            exam_name: exam.name,
            exam_date: exam.date ?? null,
            batch_name: exam.batches?.name ?? null,
            subjects: [],
            total_obtained: 0,
            total_max: 0,
            percentage: 0,
          }
        }

        const obtained = Number(row.marks_obtained ?? 0)
        const max = maxMap[`${eid}__${row.subject_id}`] ?? 0

        examMap[eid].subjects.push({
          subject_id: row.subject_id,
          subject_name: row.subjects?.name ?? 'Unknown',
          marks_obtained: row.marks_obtained,
          max_marks: max,
        })
        examMap[eid].total_obtained += obtained
        examMap[eid].total_max += max
      }

      const grouped = Object.values(examMap).map(e => ({
        ...e,
        percentage: e.total_max > 0
          ? Math.round((e.total_obtained / e.total_max) * 100)
          : 0,
      })).sort((a, b) => {
        if (!a.exam_date) return 1
        if (!b.exam_date) return -1
        return new Date(b.exam_date).getTime() - new Date(a.exam_date).getTime()
      })

      setExams(grouped)
      setLoading(false)
    }
    load()
  }, [])

  function getGrade(pct: number) {
    if (pct >= 90) return { label: 'A+', color: 'text-green-700 bg-green-50 border-green-100' }
    if (pct >= 75) return { label: 'A',  color: 'text-green-600 bg-green-50 border-green-100' }
    if (pct >= 60) return { label: 'B',  color: 'text-blue-600 bg-blue-50 border-blue-100' }
    if (pct >= 45) return { label: 'C',  color: 'text-amber-600 bg-amber-50 border-amber-100' }
    return               { label: 'F',  color: 'text-red-600 bg-red-50 border-red-100' }
  }

  // --- JSX unchanged from original below ---
  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div>
        <h1 className="text-xl font-bold text-gray-900">My Exams & Results</h1>
        <p className="text-sm text-gray-500 mt-0.5">Click any exam to view subject-wise breakdown</p>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-20 bg-white border border-gray-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : exams.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl py-16
                        flex flex-col items-center text-gray-400">
          <span className="text-4xl mb-3">📝</span>
          <p className="text-sm font-medium text-gray-500">No exam results yet</p>
          <p className="text-xs mt-1">Results will appear here once published</p>
        </div>
      ) : (
        <div className="space-y-3">
          {exams.map(exam => {
            const grade = getGrade(exam.percentage)
            const isOpen = expanded === exam.exam_id
            return (
              <div key={exam.exam_id}
                   className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                <button
                  onClick={() => setExpanded(isOpen ? null : exam.exam_id)}
                  className="w-full flex items-center gap-4 px-5 py-4 hover:bg-gray-50 transition text-left"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold text-gray-900">{exam.exam_name}</p>
                      {exam.batch_name && (
                        <span className="text-xs bg-purple-50 text-purple-700 border border-purple-100 px-2 py-0.5 rounded-full">
                          {exam.batch_name}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {exam.exam_date
                        ? new Date(exam.exam_date).toLocaleDateString('en-IN', {
                            day: 'numeric', month: 'short', year: 'numeric',
                          })
                        : 'Date not set'
                      }
                      {' · '}{exam.subjects.length} subject{exam.subjects.length !== 1 ? 's' : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 flex-shrink-0">
                    <div className="text-right">
                      <p className="text-sm font-bold text-gray-900 tabular-nums">
                        {exam.total_obtained}/{exam.total_max}
                      </p>
                      <p className="text-xs text-gray-500">{exam.percentage}%</p>
                    </div>
                    <span className={`text-xs font-bold px-2 py-1 rounded-lg border ${grade.color}`}>
                      {grade.label}
                    </span>
                    <svg className={`w-4 h-4 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                         viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M6 9l6 6 6-6"/>
                    </svg>
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-gray-100">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-gray-50 border-b border-gray-100">
                          <th className="text-left px-5 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Subject</th>
                          <th className="text-right px-5 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Marks</th>
                          <th className="text-right px-5 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">%</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50">
                        {exam.subjects.map((s, idx) => {
                          const subPct = s.max_marks > 0 && s.marks_obtained != null
                            ? Math.round((s.marks_obtained / s.max_marks) * 100) : null
                          return (
                            <tr key={idx} className="hover:bg-gray-50">
                              <td className="px-5 py-2.5 text-gray-700">{s.subject_name}</td>
                              <td className="px-5 py-2.5 text-right tabular-nums text-gray-800 font-medium">
                                {s.marks_obtained ?? '—'}/{s.max_marks}
                              </td>
                              <td className="px-5 py-2.5 text-right tabular-nums">
                                {subPct != null ? (
                                  <span className={subPct >= 60 ? 'text-green-600' : 'text-red-500'}>
                                    {subPct}%
                                  </span>
                                ) : '—'}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                      <tfoot>
                        <tr className="bg-gray-50 border-t border-gray-200">
                          <td className="px-5 py-2.5 text-xs font-semibold text-gray-600 uppercase">Total</td>
                          <td className="px-5 py-2.5 text-right font-bold text-gray-900 tabular-nums">
                            {exam.total_obtained}/{exam.total_max}
                          </td>
                          <td className="px-5 py-2.5 text-right font-bold tabular-nums">
                            <span className={exam.percentage >= 60 ? 'text-green-600' : 'text-red-500'}>
                              {exam.percentage}%
                            </span>
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}