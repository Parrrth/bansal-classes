'use client'

import { useEffect, useState, useCallback } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type ExamInfo = {
  id: string; name: string; date: string
  max_marks: number; batch_id: string; batch_name: string
}

type StudentMark = {
  studentId: string
  userId: string
  name: string
  marks: string        // string for input control
  savedMarks: number | null
  isAbsent: boolean
}

export default function ExamMarksPage() {
  const { examId } = useParams<{ examId: string }>()
  const [exam, setExam] = useState<ExamInfo | null>(null)
  const [rows, setRows] = useState<StudentMark[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)

    const { data: examData } = await supabase
      .from('exams')
      .select('id, name, date, max_marks, batch_id, batches(name)')
      .eq('id', examId)
      .single()

    if (!examData) { setLoading(false); return }

    const examInfo: ExamInfo = {
      id: examData.id,
      name: examData.name,
      date: examData.date,
      max_marks: examData.max_marks ?? 100,
      batch_id: examData.batch_id,
      batch_name: (examData as any).batches?.name ?? '—',
    }
    setExam(examInfo)

    // Get all students in this batch
    const { data: students } = await supabase
      .from('students')
      .select('id, name, user_id')
      .eq('batch_id', examData.batch_id)
      .eq('is_active', true)
      .order('name')

    // Get existing marks for this exam
    const { data: existingMarks } = await supabase
      .from('marks')
      .select('student_id, marks_obtained')
      .eq('exam_id', examId)

    const marksMap = new Map<string, number | null>()
    ;(existingMarks ?? []).forEach((m: any) => marksMap.set(m.student_id, m.marks_obtained))

    const studentRows: StudentMark[] = (students ?? []).map((s: any) => {
      const saved = marksMap.has(s.id) ? marksMap.get(s.id) : null
      const isAbsent = saved === -1
      return {
        studentId: s.id,
        userId: s.user_id,
        name: s.name ?? '—',
        marks: isAbsent ? '' : (saved !== null && saved !== undefined ? String(saved) : ''),
        savedMarks: saved ?? null,
        isAbsent: isAbsent,
      }
    })

    setRows(studentRows)
    setLoading(false)
  }, [examId])

  useEffect(() => { load() }, [load])

  function updateMarks(studentId: string, value: string) {
    setRows(prev => prev.map(r =>
      r.studentId === studentId ? { ...r, marks: value, isAbsent: false } : r
    ))
  }

  function toggleAbsent(studentId: string) {
    setRows(prev => prev.map(r =>
      r.studentId === studentId ? { ...r, isAbsent: !r.isAbsent, marks: '' } : r
    ))
  }

  async function handleSave() {
    if (!exam) return
    setSaving(true); setError(''); setSaved(false)

    const upserts = rows
      .filter(r => r.marks !== '' || r.isAbsent)
      .map(r => ({
        exam_id: examId,
        student_id: r.studentId,
        marks_obtained: r.isAbsent ? -1 : parseFloat(r.marks),
      }))

    if (upserts.length === 0) {
      setError('No marks entered yet.')
      setSaving(false); return
    }

    // Validate marks don't exceed max
    const invalid = upserts.find(u => !u.marks_obtained || (u.marks_obtained > exam.max_marks && u.marks_obtained !== -1))
    if (invalid) {
      setError(`Some marks exceed the maximum (${exam.max_marks}). Please check.`)
      setSaving(false); return
    }

    const { error } = await supabase
      .from('marks')
      .upsert(upserts, { onConflict: 'exam_id,student_id' })

    if (error) { setError(error.message); setSaving(false); return }
    setSaved(true)
    setSaving(false)
    load()
  }

  const enteredCount = rows.filter(r => r.marks !== '' || r.isAbsent).length
  const absentCount = rows.filter(r => r.isAbsent).length
  const avgMarks = rows.filter(r => r.marks !== '' && !r.isAbsent).length > 0
    ? (rows.filter(r => r.marks !== '' && !r.isAbsent)
        .reduce((sum, r) => sum + parseFloat(r.marks || '0'), 0) /
       rows.filter(r => r.marks !== '' && !r.isAbsent).length).toFixed(1)
    : null

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto space-y-4 animate-pulse">
        <div className="h-6 bg-gray-200 rounded w-48" />
        <div className="h-16 bg-gray-100 rounded-xl" />
        <div className="bg-white border border-gray-200 rounded-xl">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="flex items-center gap-4 px-5 py-4 border-b border-gray-50">
              <div className="h-8 w-8 rounded-full bg-gray-200" />
              <div className="h-4 bg-gray-200 rounded flex-1" />
              <div className="h-9 w-24 bg-gray-100 rounded-lg" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (!exam) {
    return (
      <div className="max-w-3xl mx-auto text-center py-20 text-gray-400">
        Exam not found.{' '}
        <Link href="/dashboard/admin/exams" className="text-blue-600 hover:underline">Go back</Link>
      </div>
    )
  }

  return (
    <div className="space-y-5 max-w-3xl mx-auto">

      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-gray-400">
        <Link href="/dashboard/admin/exams" className="hover:text-gray-600 transition">Exams</Link>
        <span>→</span>
        <span className="text-gray-700 font-medium truncate">{exam.name}</span>
        <span>→</span>
        <span className="text-gray-700 font-medium">Marks</span>
      </div>

      {/* Exam info bar */}
      <div className="bg-white border border-gray-200 rounded-xl px-5 py-4 flex flex-wrap gap-5 items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-gray-900">{exam.name}</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {exam.batch_name} &nbsp;·&nbsp;
            {new Date(exam.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })} &nbsp;·&nbsp;
            Max: <span className="font-semibold">{exam.max_marks}</span>
          </p>
        </div>
        <div className="flex gap-4 text-sm">
          <div className="text-center">
            <p className="text-xl font-bold text-blue-700 tabular-nums">{enteredCount}</p>
            <p className="text-xs text-gray-400">Entered</p>
          </div>
          <div className="text-center">
            <p className="text-xl font-bold text-red-500 tabular-nums">{absentCount}</p>
            <p className="text-xs text-gray-400">Absent</p>
          </div>
          {avgMarks && (
            <div className="text-center">
              <p className="text-xl font-bold text-green-600 tabular-nums">{avgMarks}</p>
              <p className="text-xs text-gray-400">Avg</p>
            </div>
          )}
          <div className="text-center">
            <p className="text-xl font-bold text-gray-700 tabular-nums">{rows.length}</p>
            <p className="text-xs text-gray-400">Total</p>
          </div>
        </div>
      </div>

      {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-3">{error}</p>}
      {saved && <p className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-4 py-3">✅ Marks saved successfully.</p>}

      {/* Marks entry table */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100 bg-gray-50">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
            Enter Marks (leave blank to skip)
          </p>
          <p className="text-xs text-gray-400">out of {exam.max_marks}</p>
        </div>

        {rows.length === 0 ? (
          <div className="px-5 py-12 text-center text-gray-400 text-sm">
            No students enrolled in this batch yet.
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {rows.map((row, idx) => {
              const marksNum = parseFloat(row.marks)
              const pct = !isNaN(marksNum) && exam.max_marks > 0
                ? Math.round((marksNum / exam.max_marks) * 100)
                : null
              const pctColor = pct === null ? '' : pct >= 75 ? 'text-green-600' : pct >= 50 ? 'text-amber-600' : 'text-red-500'

              return (
                <div key={row.studentId}
                  className={`flex items-center gap-4 px-5 py-3 transition-colors
                    ${row.isAbsent ? 'bg-red-50/50' : ''}`}>

                  {/* Rank / index */}
                  <span className="text-xs text-gray-300 w-5 text-right tabular-nums flex-shrink-0">
                    {idx + 1}
                  </span>

                  {/* Avatar + name */}
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className={`h-8 w-8 rounded-full flex items-center justify-center
                                    text-xs font-semibold flex-shrink-0
                                    ${row.isAbsent ? 'bg-red-100 text-red-400' : 'bg-blue-100 text-blue-700'}`}>
                      {row.name.charAt(0).toUpperCase()}
                    </div>
                    <span className={`text-sm font-medium truncate
                      ${row.isAbsent ? 'text-gray-400 line-through' : 'text-gray-900'}`}>
                      {row.name}
                    </span>
                  </div>

                  {/* Percentage indicator */}
                  {pct !== null && !row.isAbsent && (
                    <span className={`text-xs font-semibold tabular-nums w-12 text-right ${pctColor}`}>
                      {pct}%
                    </span>
                  )}
                  {row.isAbsent && (
                    <span className="text-xs font-semibold text-red-400 w-12 text-right">Absent</span>
                  )}
                  {pct === null && !row.isAbsent && <span className="w-12" />}

                  {/* Marks input */}
                  <input
                    type="number"
                    min={0}
                    max={exam.max_marks}
                    step="0.5"
                    disabled={row.isAbsent}
                    value={row.marks}
                    onChange={e => updateMarks(row.studentId, e.target.value)}
                    placeholder="—"
                    className={`w-20 text-center px-2 py-1.5 border rounded-lg text-sm tabular-nums
                                focus:outline-none focus:ring-2 focus:ring-blue-500 transition
                                disabled:bg-gray-100 disabled:text-gray-300 disabled:cursor-not-allowed
                                ${parseFloat(row.marks) > exam.max_marks
                                  ? 'border-red-400 bg-red-50'
                                  : 'border-gray-300'}`}
                  />

                  {/* Absent toggle */}
                  <button
                    onClick={() => toggleAbsent(row.studentId)}
                    title={row.isAbsent ? 'Mark as present' : 'Mark as absent'}
                    className={`text-xs px-2.5 py-1.5 rounded-lg border font-medium transition flex-shrink-0
                      ${row.isAbsent
                        ? 'bg-red-100 text-red-600 border-red-200 hover:bg-red-200'
                        : 'bg-gray-50 text-gray-400 border-gray-200 hover:bg-gray-100'}`}>
                    {row.isAbsent ? 'Present' : 'Absent'}
                  </button>
                </div>
              )
            })}
          </div>
        )}

        {/* Save bar */}
        {rows.length > 0 && (
          <div className="flex items-center justify-between px-5 py-4 border-t border-gray-200 bg-gray-50">
            <p className="text-xs text-gray-400">
              {enteredCount} of {rows.length} marks entered
            </p>
            <button
              onClick={handleSave}
              disabled={saving || enteredCount === 0}
              className="px-5 py-2 bg-blue-700 text-white text-sm font-semibold rounded-lg
                         hover:bg-blue-800 disabled:opacity-40 disabled:cursor-not-allowed transition">
              {saving ? 'Saving…' : 'Save All Marks'}
            </button>
          </div>
        )}
      </div>

    </div>
  )
}