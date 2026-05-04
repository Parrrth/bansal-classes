'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type Result = {
  id: string
  marks_obtained: number | null
  remarks: string | null
  exams: {
    title: string
    subject: string | null
    exam_date: string | null
    total_marks: number | null
    is_published: boolean
  }[] | null
}

export default function StudentExamsPage() {
  const { user } = useGlobalConfig()
  const [results, setResults] = useState<Result[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      if (!user) return
      const { data } = await supabase
        .from('exam_results')
        .select(`
          id,
          marks_obtained,
          remarks,
          exams (
            title,
            subject,
            exam_date,
            total_marks,
            is_published
          )
        `)
        .eq('student_id', user.id)
        .order('id', { ascending: false })

      const filtered = ((data ?? []) as Result[]).filter(r => r.exams?.[0]?.is_published === true)
      setResults(filtered)
      setLoading(false)
    }
    load()
  }, [user])

  const getPercentage = (obtained: number | null, total: number | null) => {
    if (!obtained || !total) return null
    return Math.round((obtained / total) * 100)
  }

  const getGrade = (pct: number | null) => {
    if (!pct) return null
    if (pct >= 90) return { label: 'A+', color: 'text-green-700' }
    if (pct >= 75) return { label: 'A', color: 'text-green-600' }
    if (pct >= 60) return { label: 'B', color: 'text-blue-600' }
    if (pct >= 45) return { label: 'C', color: 'text-yellow-600' }
    return { label: 'D', color: 'text-red-600' }
  }

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-800 mb-6">My Results</h1>

      {loading ? (
        <div className="space-y-3">{[...Array(4)].map((_, i) => <div key={i} className="h-16 bg-gray-100 rounded-xl animate-pulse" />)}</div>
      ) : results.length === 0 ? (
        <p className="text-center text-gray-400 py-10">No published results yet. Check back after exams.</p>
      ) : (
        <div className="space-y-3">
          {results.map(r => {
            const exam = r.exams?.[0]
            const pct = getPercentage(r.marks_obtained, exam?.total_marks ?? null)
            const grade = getGrade(pct)
            return (
              <div key={r.id} className="bg-white border border-gray-200 rounded-xl p-4 flex justify-between items-center">
                <div>
                  <p className="font-medium text-gray-800">{exam?.title ?? '—'}</p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {exam?.subject && `${exam.subject} · `}
                    {exam?.exam_date ? new Date(exam.exam_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : ''}
                  </p>
                  {r.remarks && <p className="text-xs text-gray-500 mt-1 italic">"{r.remarks}"</p>}
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-gray-800 tabular-nums">
                    {r.marks_obtained ?? '—'}
                    <span className="text-sm text-gray-400 font-normal"> / {exam?.total_marks ?? '?'}</span>
                  </p>
                  {pct !== null && (
                    <p className={`text-sm font-semibold ${grade?.color}`}>
                      {pct}% · {grade?.label}
                    </p>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}