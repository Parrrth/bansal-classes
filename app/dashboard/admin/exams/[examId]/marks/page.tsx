'use client'

import { useEffect, useState, useCallback } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type Subject = { id: string; name: string; max_marks: number }
type Student = { id: string; name: string; student_code: string | null }
type MarksMap = Record<string, Record<string, string>> // studentId -> subjectId -> value

export default function MarksEntryPage() {
  const { examId } = useParams<{ examId: string }>()
  const router = useRouter()

  const [exam, setExam] = useState<{ name: string; date: string; batch_name: string } | null>(null)
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [marks, setMarks] = useState<MarksMap>({})
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [loading, setLoading] = useState(true)
  const [errors, setErrors] = useState<string[]>([])

  const loadData = useCallback(async () => {
    setLoading(true)

    // 1. Exam details
    const { data: examData } = await supabase
      .from('exams')
      .select('name, date, batches(name), batch_id')
      .eq('id', examId)
      .single()

    if (!examData) { router.push('/dashboard/admin/exams'); return }

    setExam({
      name: examData.name,
      date: examData.date,
      batch_name: (examData.batches as any)?.name ?? '—',
    })

    // 2. Subjects for this exam
    const { data: examSubjects } = await supabase
      .from('exam_subjects')
      .select('id, max_marks, subjects(id, name)')
      .eq('exam_id', examId)
      .order('created_at')

    const subjectList: Subject[] = (examSubjects ?? []).map((es: any) => ({
      id: es.subjects.id,
      name: es.subjects.name,
      max_marks: es.max_marks,
    }))
    setSubjects(subjectList)

    // 3. Students in this batch
    const { data: studentData } = await supabase
      .from('students')
      .select('id, name, student_code')
      .eq('batch_id', (examData as any).batch_id)
      .eq('is_active', true)
      .order('name')

    setStudents(studentData ?? [])

    // 4. Existing marks
    const { data: existingMarks } = await supabase
      .from('marks')
      .select('student_id, subject_id, marks_obtained')
      .eq('exam_id', examId)

    const map: MarksMap = {}
    for (const m of existingMarks ?? []) {
      if (!map[m.student_id]) map[m.student_id] = {}
      map[m.student_id][m.subject_id] = String(m.marks_obtained)
    }
    setMarks(map)
    setLoading(false)
  }, [examId, router])

  useEffect(() => { loadData() }, [loadData])

  function handleChange(studentId: string, subjectId: string, value: string) {
    setMarks(prev => ({
      ...prev,
      [studentId]: { ...(prev[studentId] ?? {}), [subjectId]: value },
    }))
    setSaved(false)
  }

  function getTotal(studentId: string) {
    return subjects.reduce((sum, s) => {
      const v = parseFloat(marks[studentId]?.[s.id] ?? '0')
      return sum + (isNaN(v) ? 0 : v)
    }, 0)
  }

  function getMaxTotal() {
    return subjects.reduce((sum, s) => sum + s.max_marks, 0)
  }

  async function handleSave() {
    const errs: string[] = []

    // Validate
    for (const student of students) {
      for (const subject of subjects) {
        const val = marks[student.id]?.[subject.id]
        if (val === undefined || val === '') continue
        const num = parseFloat(val)
        if (isNaN(num) || num < 0) {
          errs.push(`${student.name} — ${subject.name}: invalid value`)
        } else if (num > subject.max_marks) {
          errs.push(`${student.name} — ${subject.name}: exceeds max (${subject.max_marks})`)
        }
      }
    }

    if (errs.length > 0) { setErrors(errs); return }
    setErrors([])
    setSaving(true)

    const records: any[] = []
    for (const student of students) {
      for (const subject of subjects) {
        const val = marks[student.id]?.[subject.id]
        if (val === undefined || val === '') continue
        records.push({
          exam_id: examId,
          student_id: student.id,
          subject_id: subject.id,
          marks_obtained: parseFloat(val),
        })
      }
    }

    const { error } = await supabase
      .from('marks')
      .upsert(records, { onConflict: 'exam_id,student_id,subject_id' })

    setSaving(false)
    if (error) {
      setErrors([error.message])
    } else {
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    }
  }

  function getGrade(obtained: number, max: number) {
    if (max === 0) return '—'
    const pct = (obtained / max) * 100
    if (pct >= 90) return { label: 'A+', color: 'text-emerald-700 bg-emerald-50' }
    if (pct >= 75) return { label: 'A',  color: 'text-blue-700 bg-blue-50' }
    if (pct >= 60) return { label: 'B',  color: 'text-indigo-700 bg-indigo-50' }
    if (pct >= 45) return { label: 'C',  color: 'text-amber-700 bg-amber-50' }
    if (pct >= 33) return { label: 'D',  color: 'text-orange-700 bg-orange-50' }
    return { label: 'F', color: 'text-red-700 bg-red-50' }
  }

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse p-6">
        <div className="h-7 bg-gray-200 rounded w-64" />
        <div className="h-64 bg-gray-200 rounded-xl" />
      </div>
    )
  }

  return (
    <div className="space-y-5 max-w-full">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2 text-sm text-gray-500 mb-1">
            <Link href="/dashboard/admin/exams" className="hover:text-gray-700">Exams</Link>
            <span>/</span>
            <span className="text-gray-900 font-medium">{exam?.name}</span>
            <span>/</span>
            <span>Marks Entry</span>
          </div>
          <h1 className="text-xl font-bold text-gray-900">{exam?.name} — Marks Entry</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {exam?.batch_name} · {exam?.date ? new Date(exam.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : ''}
          </p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold px-5 py-2.5 rounded-lg transition"
        >
          {saving ? (
            <><span className="h-4 w-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />Saving…</>
          ) : saved ? (
            <>✅ Saved!</>
          ) : (
            <>💾 Save All Marks</>
          )}
        </button>
      </div>

      {/* Summary pills */}
      <div className="flex gap-3 flex-wrap">
        <div className="bg-blue-50 text-blue-700 text-sm font-medium px-3 py-1.5 rounded-full">
          📚 {subjects.length} Subject{subjects.length !== 1 ? 's' : ''}
        </div>
        <div className="bg-purple-50 text-purple-700 text-sm font-medium px-3 py-1.5 rounded-full">
          🎓 {students.length} Student{students.length !== 1 ? 's' : ''}
        </div>
        <div className="bg-gray-100 text-gray-700 text-sm font-medium px-3 py-1.5 rounded-full">
          Max Total: {getMaxTotal()} marks
        </div>
      </div>

      {/* Errors */}
      {errors.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4">
          <p className="text-sm font-semibold text-red-800 mb-2">⚠️ Fix these before saving:</p>
          <ul className="space-y-1">
            {errors.map((e, i) => <li key={i} className="text-sm text-red-700">• {e}</li>)}
          </ul>
        </div>
      )}

      {/* No subjects warning */}
      {subjects.length === 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-6 text-center">
          <p className="text-amber-800 font-medium">No subjects added to this exam yet.</p>
          <Link href="/dashboard/admin/exams" className="text-sm text-amber-700 underline mt-1 inline-block">
            Go to Exams → add subjects first
          </Link>
        </div>
      )}

      {/* Marks Grid */}
      {subjects.length > 0 && students.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="text-left px-4 py-3 font-semibold text-gray-700 whitespace-nowrap sticky left-0 bg-gray-50 z-10 min-w-[180px]">
                    Student
                  </th>
                  {subjects.map(s => (
                    <th key={s.id} className="px-3 py-3 font-semibold text-gray-700 text-center min-w-[110px]">
                      <div>{s.name}</div>
                      <div className="text-xs font-normal text-gray-400">/ {s.max_marks}</div>
                    </th>
                  ))}
                  <th className="px-4 py-3 font-semibold text-gray-700 text-center min-w-[100px] whitespace-nowrap">
                    Total<div className="text-xs font-normal text-gray-400">/ {getMaxTotal()}</div>
                  </th>
                  <th className="px-4 py-3 font-semibold text-gray-700 text-center min-w-[70px]">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {students.map((student, idx) => {
                  const total = getTotal(student.id)
                  const grade = getGrade(total, getMaxTotal())
                  return (
                    <tr key={student.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}>
                      <td className={`px-4 py-2.5 sticky left-0 z-10 ${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}>
                        <div className="font-medium text-gray-900">{student.name}</div>
                        {student.student_code && (
                          <div className="text-xs text-gray-400">{student.student_code}</div>
                        )}
                      </td>
                      {subjects.map(s => {
                        const val = marks[student.id]?.[s.id] ?? ''
                        const num = parseFloat(val)
                        const isOver = !isNaN(num) && num > s.max_marks
                        return (
                          <td key={s.id} className="px-3 py-2 text-center">
                            <input
                              type="number"
                              min={0}
                              max={s.max_marks}
                              step="0.5"
                              value={val}
                              onChange={e => handleChange(student.id, s.id, e.target.value)}
                              placeholder="—"
                              className={`w-20 text-center border rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 transition
                                ${isOver ? 'border-red-400 bg-red-50 text-red-700' : 'border-gray-200 bg-white hover:border-gray-300'}`}
                            />
                          </td>
                        )
                      })}
                      <td className="px-4 py-2 text-center font-semibold text-gray-900 tabular-nums">
                        {total > 0 ? total : '—'}
                      </td>
                      <td className="px-4 py-2 text-center">
                        {total > 0 && typeof grade === 'object' ? (
                          <span className={`text-xs font-bold px-2 py-1 rounded-full ${grade.color}`}>
                            {grade.label}
                          </span>
                        ) : '—'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Footer summary */}
          <div className="border-t border-gray-100 px-5 py-3 bg-gray-50 flex items-center justify-between">
            <p className="text-xs text-gray-500">
              Click any cell to edit · Tab to move · Values auto-validate against max marks
            </p>
            <button
              onClick={handleSave}
              disabled={saving}
              className="text-sm font-semibold bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white px-4 py-2 rounded-lg transition"
            >
              {saving ? 'Saving…' : saved ? '✅ Saved!' : '💾 Save All'}
            </button>
          </div>
        </div>
      )}

      {students.length === 0 && subjects.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-6 text-center">
          <p className="text-amber-800 font-medium">No active students found in this batch.</p>
        </div>
      )}
    </div>
  )
}