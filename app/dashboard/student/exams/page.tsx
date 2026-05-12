'use client'

import { useEffect, useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useStudent } from '@/context/StudentContext'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

const supabase = createClient()

type MarkRow = {
  marks_obtained: number
  subject_id: string
  exam_id: string
  exams: { name: string; date: string; type: string | null } | null
  exam_subjects: { max_marks: number } | { max_marks: number }[] | null
  subjects: { name: string } | null
}

type SubjectResult = { subject: string; obtained: number; max: number }
type ExamGroup = {
  exam_id: string; name: string; date: string; type: string | null
  subjects: SubjectResult[]
  total: number; max: number; pct: number
}

type UpcomingExam = { id: string; name: string; date: string; type: string | null }

function gradeFor(pct: number) {
  if (pct >= 90) return { l: 'A+', c: 'text-emerald-700 bg-emerald-50 border-emerald-200' }
  if (pct >= 75) return { l: 'A',  c: 'text-blue-700 bg-blue-50 border-blue-200' }
  if (pct >= 60) return { l: 'B',  c: 'text-indigo-700 bg-indigo-50 border-indigo-200' }
  if (pct >= 45) return { l: 'C',  c: 'text-amber-700 bg-amber-50 border-amber-200' }
  if (pct >= 33) return { l: 'D',  c: 'text-orange-700 bg-orange-50 border-orange-200' }
  return { l: 'F', c: 'text-red-700 bg-red-50 border-red-200' }
}

export default function ExamsPage() {
  const student = useStudent()
  const { config } = useGlobalConfig()
  const secondaryColor = config?.secondary_color ?? '#059669'

  const [exams,    setExams]    = useState<ExamGroup[]>([])
  const [upcoming, setUpcoming] = useState<UpcomingExam[]>([])
  const [expanded, setExpanded] = useState<string | null>(null)
  const [loading,  setLoading]  = useState(true)
  const [error,    setError]    = useState<string | null>(null)

  useEffect(() => {
    if (!student) return
    Promise.all([
      supabase
        .from('marks')
        .select('marks_obtained, subject_id, exam_id, exams(name, date, type), exam_subjects!inner(max_marks), subjects(name)')
        .eq('student_id', student.id),
      student.batch_id
        ? supabase.from('exams')
            .select('id, name, date, type')
            .eq('batch_id', student.batch_id)
            .gte('date', new Date().toISOString().split('T')[0])
            .lte('date', new Date(Date.now() + 14*24*60*60*1000).toISOString().split('T')[0])
            .order('date').limit(3)
        : Promise.resolve({ data: [] }),
    ]).then(([{ data: marksData, error: mErr }, { data: upData }]) => {
      if (mErr) { setError('Could not load results. Please refresh.'); setLoading(false); return }

      // Group by exam
      const examMap = new Map<string, ExamGroup>()
      for (const m of (marksData ?? []) as MarkRow[]) {
        if (!m.exams) continue
        const es = Array.isArray(m.exam_subjects) ? m.exam_subjects[0] : m.exam_subjects
        const obtained = Number(m.marks_obtained)
        const max      = Number(es?.max_marks ?? 0)
        const subName  = (m.subjects as any)?.name ?? 'Unknown'

        if (!examMap.has(m.exam_id)) {
          examMap.set(m.exam_id, {
            exam_id: m.exam_id,
            name:    m.exams.name,
            date:    m.exams.date,
            type:    m.exams.type,
            subjects: [], total: 0, max: 0, pct: 0,
          })
        }
        const eg = examMap.get(m.exam_id)!
        eg.subjects.push({ subject: subName, obtained, max })
        eg.total += obtained
        eg.max   += max
      }
      const grouped = [...examMap.values()].map(eg => ({
        ...eg, pct: eg.max > 0 ? Math.round((eg.total / eg.max) * 100) : 0,
      })).sort((a, b) => b.date.localeCompare(a.date))

      setExams(grouped)
      setUpcoming((upData ?? []) as UpcomingExam[])
      setLoading(false)
    }).catch(() => { setError('Unexpected error.'); setLoading(false) })
  }, [student])

  // Stats
  const best    = exams.length ? exams.reduce((a, b) => a.pct > b.pct ? a : b) : null
  const average = exams.length ? Math.round(exams.reduce((s, e) => s + e.pct, 0) / exams.length) : null
  const latest  = exams[0] ?? null

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse max-w-3xl mx-auto">
        <div className="h-24 bg-gray-200 rounded-xl" />
        <div className="h-40 bg-gray-200 rounded-xl" />
        <div className="h-40 bg-gray-200 rounded-xl" />
      </div>
    )
  }

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <h1 className="text-xl font-bold text-gray-900">Exam Results</h1>

      {/* Upcoming exams alert */}
      {upcoming.map(ex => (
        <div key={ex.id} className="flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
          <span>📅</span>
          <div>
            <p className="text-sm font-semibold text-amber-800">Upcoming: {ex.name}</p>
            <p className="text-xs text-amber-600">
              {new Date(ex.date).toLocaleDateString('en-IN', { weekday:'long', day:'numeric', month:'long' })}
              {ex.type ? ` · ${ex.type.replace('_',' ')}` : ''}
            </p>
          </div>
        </div>
      ))}

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-5 py-4 text-sm text-red-700">⚠️ {error}</div>
      )}

      {/* Stats row */}
      {exams.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Best Score',    value: best   ? `${best.pct}%`    : '—', sub: best?.name ?? '' },
            { label: 'Latest Score',  value: latest ? `${latest.pct}%`  : '—', sub: latest?.name ?? '' },
            { label: 'Average Score', value: average !== null ? `${average}%` : '—', sub: `${exams.length} exam${exams.length > 1 ? 's' : ''}` },
          ].map(s => (
            <div key={s.label} className="bg-white border border-gray-200 rounded-xl p-3">
              <p className="text-xl font-bold tabular-nums text-gray-900">{s.value}</p>
              <p className="text-[11px] text-gray-500 mt-0.5">{s.label}</p>
              <p className="text-[10px] text-gray-400 truncate">{s.sub}</p>
            </div>
          ))}
        </div>
      )}

      {/* Exam list */}
      {exams.length === 0 ? (
        <div className="flex flex-col items-center py-16 text-center">
          <span className="text-5xl mb-4">📝</span>
          <h3 className="text-base font-semibold text-gray-800">No results published yet</h3>
          <p className="text-sm text-gray-500 mt-1 max-w-xs">Results will appear here once your admin publishes them</p>
        </div>
      ) : (
        <div className="space-y-3">
          {exams.map(ex => {
            const grade = gradeFor(ex.pct)
            const isOpen = expanded === ex.exam_id
            return (
              <div key={ex.exam_id} className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                <button
                  onClick={() => setExpanded(isOpen ? null : ex.exam_id)}
                  className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-gray-50 transition"
                >
                  <div>
                    <p className="text-sm font-semibold text-gray-900">{ex.name}</p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {new Date(ex.date).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' })}
                      {ex.type ? ` · ${ex.type.replace('_',' ')}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="text-sm font-bold tabular-nums text-gray-900">{ex.total}/{ex.max}</p>
                      <p className="text-xs text-gray-500">{ex.pct}%</p>
                    </div>
                    <span className={`text-xs font-bold px-2 py-1 rounded-full border ${grade.c}`}>{grade.l}</span>
                    <span className="text-gray-400 text-sm">{isOpen ? '▲' : '▼'}</span>
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-gray-100">
                    <div className="divide-y divide-gray-50">
                      {ex.subjects.map((sub, i) => {
                        const sPct = sub.max > 0 ? Math.round((sub.obtained / sub.max) * 100) : 0
                        const sg = gradeFor(sPct)
                        return (
                          <div key={i} className="flex items-center justify-between px-5 py-2.5">
                            <p className="text-xs text-gray-700">{sub.subject}</p>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold text-gray-800">{sub.obtained}/{sub.max}</span>
                              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full border ${sg.c}`}>{sg.l}</span>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                    {/* Progress bar */}
                    <div className="px-5 pb-4 pt-2">
                      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${ex.pct}%`, background: ex.pct >= 75 ? '#10b981' : ex.pct >= 45 ? '#f59e0b' : '#ef4444' }}
                        />
                      </div>
                    </div>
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
