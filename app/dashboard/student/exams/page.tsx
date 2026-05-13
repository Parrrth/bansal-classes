'use client'

import { useEffect, useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useStudent } from '@/context/StudentContext'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

type Subject = { id: string; name: string }
type ExamSubject = { id: string; subject_id: string; max_marks: number; subjects: Subject }
type Mark = { subject_id: string; marks_obtained: number | null }
type Exam = { id: string; name: string; date: string | null; type: string | null; exam_subjects: ExamSubject[]; marks: Mark[] }
type UpcomingExam = { id: string; name: string; date: string; type: string | null }

const TYPE_COLORS: Record<string, string> = {
  unit_test: 'bg-blue-50 text-blue-700 border-blue-200',
  mid_term:  'bg-purple-50 text-purple-700 border-purple-200',
  final:     'bg-red-50 text-red-700 border-red-200',
  mock:      'bg-orange-50 text-orange-700 border-orange-200',
}

const LINE_COLORS = ['#059669','#2563eb','#9333ea','#f59e0b','#ef4444','#06b6d4']

export default function StudentExamsPage() {
  const student = useStudent()
  const config  = useGlobalConfig()
  const accent  = config?.secondary_color ?? '#059669'

  const [exams, setExams]         = useState<Exam[]>([])
  const [upcoming, setUpcoming]   = useState<UpcomingExam[]>([])
  const [loading, setLoading]     = useState(true)
  const [error, setError]         = useState<string | null>(null)
  const [expanded, setExpanded]   = useState<string | null>(null)

  useEffect(() => {
    if (!student) return
    const supabase = createClient()

    Promise.all([
      supabase
        .from('exams')
        .select('id, name, date, type, exam_subjects(id, subject_id, max_marks, subjects(id, name)), marks(subject_id, marks_obtained)')
        .eq('batch_id', student.batch_id)
        .eq('marks.student_id', student.id)
        .order('date', { ascending: false }),
      fetch('/api/student/upcoming-exams').then(r => r.json()),
    ]).then(([{ data, error: e }, upcomingData]) => {
      if (e) { setError('Could not load exam results.'); setLoading(false); return }
      setExams((data as any[]) ?? [])
      setUpcoming(Array.isArray(upcomingData) ? upcomingData : [])
      setLoading(false)
    })
  }, [student])

  function getScore(exam: Exam) {
    const totalMax = exam.exam_subjects.reduce((s, es) => s + es.max_marks, 0)
    const totalObt = exam.marks.reduce((s, m) => s + (m.marks_obtained ?? 0), 0)
    return totalMax > 0 ? Math.round((totalObt / totalMax) * 100) : null
  }

  const allSubjects = useMemo(() => {
    const map = new Map<string, string>()
    exams.forEach(e => e.exam_subjects.forEach(es => map.set(es.subject_id, es.subjects.name)))
    return [...map.entries()].map(([id, name]) => ({ id, name }))
  }, [exams])

  const scores = useMemo(() => getScore, [exams])

  const summary = useMemo(() => {
    const scored = exams.map(e => getScore(e)).filter((s): s is number => s !== null)
    if (scored.length === 0) return null
    const best = Math.max(...scored)
    const bestExam = exams.find(e => getScore(e) === best)
    const latest = scored[0]
    const avg = Math.round(scored.reduce((a, b) => a + b, 0) / scored.length)
    return { best, bestExam, latest, avg, count: scored.length }
  }, [exams])

  if (loading) return (
    <div className="space-y-4 max-w-3xl mx-auto">
      {[...Array(3)].map((_, i) => <div key={i} className="h-24 bg-gray-200 rounded-xl animate-pulse" />)}
    </div>
  )

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Exam Results</h1>
        <p className="text-sm text-gray-500 mt-0.5">Your performance across all exams</p>
      </div>

      {error && <div className="bg-red-50 border border-red-200 rounded-xl px-5 py-4 text-sm text-red-700">⚠️ {error}</div>}

      {/* Upcoming exam alert */}
      {upcoming.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-4 flex items-start gap-3">
          <span className="text-xl">📅</span>
          <div>
            <p className="text-sm font-semibold text-amber-800">Upcoming Exam</p>
            {upcoming.slice(0, 2).map(u => (
              <p key={u.id} className="text-sm text-amber-700">
                {u.name} — {new Date(u.date).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}
              </p>
            ))}
          </div>
        </div>
      )}

      {/* Summary stats */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Total Exams', value: summary.count },
            { label: 'Best Score',  value: `${summary.best}%` },
            { label: 'Latest Score', value: `${summary.latest}%` },
            { label: 'Average',     value: `${summary.avg}%` },
          ].map(s => (
            <div key={s.label} className="bg-white border border-gray-200 rounded-xl p-4 text-center">
              <p className="text-2xl font-bold tabular-nums text-gray-900">{s.value}</p>
              <p className="text-xs text-gray-500 mt-1">{s.label}</p>
            </div>
          ))}
        </div>
      )}

      {/* Performance mini chart (simple CSS bars since no chart lib dependency) */}
      {exams.length >= 2 && (
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-900">Performance Trend</h2>
            <p className="text-xs text-gray-400 mt-0.5">Overall % score per exam (latest on right)</p>
          </div>
          <div className="px-5 py-5">
            <div className="flex items-end gap-2 h-32">
              {[...exams].reverse().map(exam => {
                const score = getScore(exam)
                if (score === null) return null
                const height = `${score}%`
                const color = score >= 75 ? '#059669' : score >= 50 ? '#f59e0b' : '#ef4444'
                return (
                  <div key={exam.id} className="flex-1 flex flex-col items-center gap-1 group relative">
                    <div className="w-full rounded-t-md transition-all" style={{ height, backgroundColor: color, minHeight: '4px' }} />
                    <p className="text-xs text-gray-400 text-center truncate w-full">
                      {exam.name.split(' ').slice(0, 2).join(' ')}
                    </p>
                    {/* Tooltip */}
                    <div className="absolute bottom-full mb-1 bg-gray-800 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap z-10">
                      {exam.name}: {score}%
                    </div>
                  </div>
                )
              })}
            </div>
            <div className="flex justify-between text-xs text-gray-400 mt-1">
              <span>Oldest</span><span>Latest</span>
            </div>
          </div>
        </div>
      )}

      {exams.length === 0 ? (
        <div className="flex flex-col items-center py-16 text-center">
          <span className="text-5xl mb-4">📝</span>
          <h3 className="text-base font-semibold text-gray-800">No results published</h3>
          <p className="text-sm text-gray-500 mt-1 max-w-xs">Results will appear here once your admin publishes them</p>
        </div>
      ) : (
        <div className="space-y-3">
          {exams.map(exam => {
            const score = getScore(exam)
            const isOpen = expanded === exam.id
            const typeStyle = TYPE_COLORS[exam.type ?? ''] ?? 'bg-gray-50 text-gray-700 border-gray-200'

            return (
              <div key={exam.id} className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
                <button
                  className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-gray-50 transition"
                  onClick={() => setExpanded(isOpen ? null : exam.id)}
                >
                  <div className="flex items-center gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-gray-900">{exam.name}</p>
                        {exam.type && (
                          <span className={`text-xs px-2 py-0.5 rounded-full border font-medium capitalize ${typeStyle}`}>
                            {exam.type.replace('_',' ')}
                          </span>
                        )}
                      </div>
                      {exam.date && (
                        <p className="text-xs text-gray-400 mt-0.5">
                          {new Date(exam.date).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    {score !== null ? (
                      <div className="text-right">
                        <p className={`text-lg font-bold tabular-nums ${score >= 75 ? 'text-emerald-600' : score >= 50 ? 'text-amber-600' : 'text-red-600'}`}>
                          {score}%
                        </p>
                      </div>
                    ) : (
                      <span className="text-xs text-gray-400">No marks</span>
                    )}
                    <span className="text-gray-400 text-sm">{isOpen ? '▲' : '▼'}</span>
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-gray-100 divide-y divide-gray-50">
                    {exam.exam_subjects.map(es => {
                      const mark = exam.marks.find(m => m.subject_id === es.subject_id)
                      const obt  = mark?.marks_obtained ?? null
                      const pct  = obt !== null ? Math.round((obt / es.max_marks) * 100) : null
                      return (
                        <div key={es.id} className="flex items-center justify-between px-5 py-3">
                          <p className="text-sm text-gray-700">{es.subjects.name}</p>
                          <div className="flex items-center gap-3">
                            <div className="w-24 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                              <div className="h-full rounded-full" style={{ width: pct ? `${pct}%` : '0%', backgroundColor: pct && pct >= 75 ? '#059669' : '#f59e0b' }} />
                            </div>
                            <span className="text-sm font-medium text-gray-800 tabular-nums w-16 text-right">
                              {obt !== null ? `${obt} / ${es.max_marks}` : '—'}
                            </span>
                          </div>
                        </div>
                      )
                    })}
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
