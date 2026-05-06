// app/dashboard/student/marks/page.tsx
'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type MarkRow = {
  id: string
  marks_obtained: number
  subject_id: string | null
  subject_name: string | null
  exam_id: string | null
  exam_name: string | null
  exam_date: string | null
  max_marks: number | null
}

type ExamGroup = {
  exam_id: string
  exam_name: string
  exam_date: string | null
  subjects: MarkRow[]
  total_obtained: number
  total_max: number
}

export default function StudentMarksPage() {
  const [examGroups, setExamGroups] = useState<ExamGroup[]>([])
  const [loading, setLoading]       = useState(true)
  const [expandedExam, setExpandedExam] = useState<string | null>(null)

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

      // Fetch marks joined with subjects and exams (no max_marks on exams table)
      const { data: marksData } = await supabase
        .from('marks')
        .select(`
          id,
          marks_obtained,
          subject_id,
          exam_id,
          subjects ( name ),
          exams ( name, date )
        `)
        .eq('student_id', studentData.id)
        .order('exam_id')

      if (!marksData || marksData.length === 0) { setLoading(false); return }

      // Collect unique exam_ids to fetch max_marks from exam_subjects
      const examIds = [...new Set((marksData as any[]).map(r => r.exam_id).filter(Boolean))]

      const { data: examSubjectsData } = await supabase
        .from('exam_subjects')
        .select('exam_id, subject_id, max_marks')
        .in('exam_id', examIds)

      // Build lookup: "examId__subjectId" → max_marks
      const maxMap: Record<string, number> = {}
      for (const es of examSubjectsData ?? []) {
        maxMap[`${es.exam_id}__${es.subject_id}`] = Number(es.max_marks)
      }

      // Build flat rows
      const rows: MarkRow[] = (marksData as any[]).map(m => ({
        id:             m.id,
        marks_obtained: Number(m.marks_obtained),
        subject_id:     m.subject_id,
        subject_name:   m.subjects?.name ?? null,
        exam_id:        m.exam_id,
        exam_name:      m.exams?.name ?? null,
        exam_date:      m.exams?.date ?? null,
        max_marks:      m.subject_id && m.exam_id
                          ? (maxMap[`${m.exam_id}__${m.subject_id}`] ?? null)
                          : null,
      }))

      // Group by exam
      const map = new Map<string, ExamGroup>()
      for (const row of rows) {
        if (!row.exam_id) continue
        if (!map.has(row.exam_id)) {
          map.set(row.exam_id, {
            exam_id:        row.exam_id,
            exam_name:      row.exam_name ?? 'Unnamed Exam',
            exam_date:      row.exam_date,
            subjects:       [],
            total_obtained: 0,
            total_max:      0,
          })
        }
        const group = map.get(row.exam_id)!
        group.subjects.push(row)
        group.total_obtained += row.marks_obtained
        group.total_max      += row.max_marks ?? 0
      }

      const groups = Array.from(map.values()).sort((a, b) => {
        if (!a.exam_date && !b.exam_date) return 0
        if (!a.exam_date) return 1
        if (!b.exam_date) return -1
        return new Date(b.exam_date).getTime() - new Date(a.exam_date).getTime()
      })

      setExamGroups(groups)
      if (groups.length > 0) setExpandedExam(groups[0].exam_id)
      setLoading(false)
    }
    load()
  }, [])

  // Overall stats
  const totalObtained = examGroups.reduce((s, g) => s + g.total_obtained, 0)
  const totalMax      = examGroups.reduce((s, g) => s + g.total_max, 0)
  const overallPct    = totalMax > 0 ? Math.round((totalObtained / totalMax) * 100) : null

  return (
    <div className="max-w-4xl mx-auto space-y-5">

      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-gray-900">My Marks</h1>
        <p className="text-sm text-gray-500 mt-0.5">Subject-wise results for all your exams</p>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-20 bg-white border border-gray-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : examGroups.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl py-16
                        flex flex-col items-center text-gray-400">
          <span className="text-4xl mb-3">📝</span>
          <p className="text-sm font-medium text-gray-500">No marks recorded yet</p>
          <p className="text-xs mt-1 text-gray-400">Your results will appear here after exams are entered by admin</p>
        </div>
      ) : (
        <>
          {/* Overall summary */}
          {overallPct !== null && (
            <div className="grid grid-cols-3 gap-4">
              <SummaryCard label="Exams"          value={examGroups.length}         color="text-gray-800" />
              <SummaryCard label="Total Obtained" value={`${totalObtained}`}        color="text-blue-700" />
              <SummaryCard
                label="Overall %"
                value={`${overallPct}%`}
                color={overallPct >= 60 ? 'text-green-600' : overallPct >= 40 ? 'text-amber-600' : 'text-red-600'}
                sub={overallPct >= 60 ? 'Good' : overallPct >= 40 ? 'Average' : 'Needs improvement'}
              />
            </div>
          )}

          {/* Exam groups */}
          <div className="space-y-3">
            {examGroups.map(group => {
              const pct     = group.total_max > 0 ? Math.round((group.total_obtained / group.total_max) * 100) : null
              const isOpen  = expandedExam === group.exam_id
              const pctColor =
                pct === null    ? 'text-gray-400' :
                pct >= 60       ? 'text-green-600' :
                pct >= 40       ? 'text-amber-600' : 'text-red-600'
              const barColor  =
                pct === null    ? 'bg-gray-300' :
                pct >= 60       ? 'bg-green-500' :
                pct >= 40       ? 'bg-amber-400' : 'bg-red-500'

              return (
                <div key={group.exam_id}
                     className="bg-white border border-gray-200 rounded-xl overflow-hidden">

                  {/* Exam header — click to expand */}
                  <button
                    onClick={() => setExpandedExam(isOpen ? null : group.exam_id)}
                    className="w-full flex items-center gap-4 px-5 py-4 hover:bg-gray-50
                               transition text-left"
                  >
                    <span className={`text-gray-400 transition-transform duration-200 flex-shrink-0
                                      ${isOpen ? 'rotate-90' : ''}`}>
                      ▶
                    </span>

                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-gray-900">{group.exam_name}</p>
                      {group.exam_date && (
                        <p className="text-xs text-gray-500 mt-0.5">
                          {new Date(group.exam_date).toLocaleDateString('en-IN', {
                            day: 'numeric', month: 'short', year: 'numeric',
                          })}
                        </p>
                      )}
                    </div>

                    <div className="flex-shrink-0 text-right">
                      {group.total_max > 0 ? (
                        <>
                          <p className="text-sm font-bold text-gray-900 tabular-nums">
                            {group.total_obtained}
                            <span className="text-xs font-normal text-gray-400"> / {group.total_max}</span>
                          </p>
                          {pct !== null && (
                            <p className={`text-xs font-semibold tabular-nums ${pctColor}`}>{pct}%</p>
                          )}
                        </>
                      ) : (
                        <p className="text-xs text-gray-400">{group.subjects.length} subject{group.subjects.length !== 1 ? 's' : ''}</p>
                      )}
                    </div>
                  </button>

                  {/* Progress bar */}
                  {pct !== null && (
                    <div className="px-5 pb-3 -mt-2">
                      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Expanded subject breakdown */}
                  {isOpen && (
                    <div className="border-t border-gray-100">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="bg-gray-50 border-b border-gray-100">
                            <th className="text-left px-5 py-2.5 text-xs font-semibold
                                           text-gray-500 uppercase tracking-wide">Subject</th>
                            <th className="text-right px-5 py-2.5 text-xs font-semibold
                                           text-gray-500 uppercase tracking-wide">Marks</th>
                            <th className="text-right px-5 py-2.5 text-xs font-semibold
                                           text-gray-500 uppercase tracking-wide hidden sm:table-cell">%</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                          {group.subjects.map(sub => {
                            const subPct = sub.max_marks && sub.max_marks > 0
                              ? Math.round((sub.marks_obtained / sub.max_marks) * 100)
                              : null
                            const subColor =
                              subPct === null ? 'text-gray-400' :
                              subPct >= 60    ? 'text-green-600' :
                              subPct >= 40    ? 'text-amber-600' : 'text-red-600'
                            return (
                              <tr key={sub.id} className="hover:bg-gray-50 transition">
                                <td className="px-5 py-3 text-gray-800 font-medium">
                                  {sub.subject_name ?? <span className="text-gray-400">Unknown subject</span>}
                                </td>
                                <td className="px-5 py-3 text-right tabular-nums font-semibold text-gray-900">
                                  {sub.marks_obtained}
                                  {sub.max_marks != null && (
                                    <span className="text-xs font-normal text-gray-400"> / {sub.max_marks}</span>
                                  )}
                                </td>
                                <td className={`px-5 py-3 text-right tabular-nums text-xs font-semibold
                                                hidden sm:table-cell ${subColor}`}>
                                  {subPct !== null ? `${subPct}%` : '—'}
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                        {group.total_max > 0 && (
                          <tfoot>
                            <tr className="bg-gray-50 border-t border-gray-200">
                              <td className="px-5 py-2.5 text-xs font-bold text-gray-600 uppercase tracking-wide">
                                Total
                              </td>
                              <td className="px-5 py-2.5 text-right tabular-nums text-sm font-bold text-gray-900">
                                {group.total_obtained}
                                <span className="text-xs font-normal text-gray-400"> / {group.total_max}</span>
                              </td>
                              <td className={`px-5 py-2.5 text-right tabular-nums text-xs font-bold
                                              hidden sm:table-cell ${pctColor}`}>
                                {pct !== null ? `${pct}%` : '—'}
                              </td>
                            </tr>
                          </tfoot>
                        )}
                      </table>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}

function SummaryCard({
  label, value, color, sub,
}: { label: string; value: string | number; color: string; sub?: string }) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl px-4 py-4">
      <p className="text-xs text-gray-500 font-medium">{label}</p>
      <p className={`text-2xl font-bold mt-1 tabular-nums ${color}`}>{value}</p>
      {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
    </div>
  )
}
