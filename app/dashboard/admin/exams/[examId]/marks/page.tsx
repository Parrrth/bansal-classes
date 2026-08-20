// app/dashboard/admin/exams/[examId]/marks/page.tsx
// FIX: saveAll() now calls /api/admin/manage-marks once per subject.
//      That route resolves tenant_id server-side via SSR Supabase client.
//      Direct browser-side supabase.from('marks').upsert() removed —
//      it never sent tenant_id so hit the NOT NULL constraint every time.
'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import toast from 'react-hot-toast'

const supabase = createClient()

type SubjectOption = {
  id: string
  subject_id: string
  subject_name: string
  max_marks: number
}

type StudentRow = {
  id: string
  name: string
  roll_number: string | null
  marks: Record<string, string> // subject_id -> entered value
}

export default function AdminMarksUploadPage() {
  const { examId } = useParams<{ examId: string }>()

  const [examName, setExamName] = useState('')
  const [subjects, setSubjects] = useState<SubjectOption[]>([])
  const [students, setStudents] = useState<StudentRow[]>([])
  const [saving,   setSaving]   = useState(false)
  const [loading,  setLoading]  = useState(true)
  const [saved,    setSaved]    = useState<Set<string>>(new Set())

  const load = useCallback(async () => {
    setLoading(true)

    const { data: exam } = await supabase
      .from('exams')
      .select('id, name, batch_id')
      .eq('id', examId)
      .single()
    if (!exam) { setLoading(false); return }
    setExamName(exam.name)

    const { data: esRows } = await supabase
      .from('exam_subjects')
      .select('id, subject_id, max_marks, subjects(name)')
      .eq('exam_id', examId)
    const subjectList: SubjectOption[] = (esRows ?? []).map((r: any) => ({
      id:           r.id,
      subject_id:   r.subject_id,
      subject_name: r.subjects?.name ?? '—',
      max_marks:    r.max_marks ?? 0,
    }))
    setSubjects(subjectList)

    const { data: studentData } = await supabase
      .from('students')
      .select('id, name, student_code')
      .eq('batch_id', exam.batch_id)
      .order('roll_number', { ascending: true })

    const studentIds = (studentData ?? []).map((s: any) => s.id)

    let existingMarksMap: Record<string, Record<string, string>> = {}
    if (studentIds.length > 0 && subjectList.length > 0) {
      const { data: mData } = await supabase
        .from('marks')
        .select('student_id, subject_id, marks_obtained')
        .eq('exam_id', examId)
        .in('student_id', studentIds)
      for (const m of (mData ?? []) as any[]) {
        if (!existingMarksMap[m.student_id]) existingMarksMap[m.student_id] = {}
        existingMarksMap[m.student_id][m.subject_id] = String(m.marks_obtained ?? '')
      }
    }

    const rows: StudentRow[] = (studentData ?? []).map((s: any) => ({
      id:          s.id,
      name:        s.name ?? '—',
      roll_number: s.student_code ?? null,
      marks:       existingMarksMap[s.id] ?? {},
    }))
    setStudents(rows)
    setSaved(new Set<string>(Object.keys(existingMarksMap)))
    setLoading(false)
  }, [examId])

  useEffect(() => {
    if (!examId) return
    load()
  }, [examId, load])

  function handleInput(studentId: string, subjectId: string, value: string) {
    setStudents(prev => prev.map(s =>
      s.id === studentId
        ? { ...s, marks: { ...s.marks, [subjectId]: value } }
        : s
    ))
  }

  async function saveAll() {
    setSaving(true)
    try {
      // Validate all entries before any network call
      for (const student of students) {
        for (const sub of subjects) {
          const val = student.marks[sub.subject_id]
          if (val === '' || val === undefined) continue
          const num = parseFloat(val)
          if (isNaN(num)) continue
          if (num > sub.max_marks) {
            toast.error(`${student.name}: ${sub.subject_name} exceeds max marks (${sub.max_marks})`)
            setSaving(false)
            return
          }
        }
      }

      // FIX: call /api/admin/manage-marks once per subject.
      // That route reads the auth session server-side, looks up adminRow.tenant_id
      // from the admins table using the SSR Supabase client, and injects it into
      // the upsert. The browser client cannot read admins due to RLS.
      let totalSaved = 0
      for (const sub of subjects) {
        const marksForSubject = students.map(student => ({
          studentId:      student.id,
          marksObtained:  student.marks[sub.subject_id] ?? '',
          isAbsent:       false,
        })).filter(m => m.marksObtained !== '' && m.marksObtained !== undefined)

        if (marksForSubject.length === 0) continue

        const res = await fetch('/api/admin/manage-marks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            examId,
            subjectId: sub.subject_id,
            marks:     marksForSubject,
          }),
        })

        const json = await res.json()
        if (!res.ok) throw new Error(json.error ?? `Failed to save ${sub.subject_name}`)
        totalSaved += json.saved ?? 0
      }

      toast.success(`Saved marks for ${totalSaved} entries`)
      const newSaved = new Set(saved)
      for (const student of students) newSaved.add(student.id)
      setSaved(newSaved)
    } catch (err: any) {
      toast.error(err.message ?? 'Failed to save marks')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto space-y-4">
        <div className="h-8 w-64 bg-gray-100 rounded animate-pulse" />
        <div className="h-80 bg-white rounded-xl border border-gray-100 animate-pulse" />
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Enter Marks</h1>
          <p className="text-sm text-gray-500 mt-0.5">{examName}</p>
        </div>
        <button
          onClick={saveAll}
          disabled={saving}
          className="px-5 py-2 bg-teal-600 text-white text-sm font-semibold rounded-lg
                     hover:bg-teal-700 disabled:opacity-60 disabled:cursor-not-allowed transition"
        >
          {saving ? 'Saving…' : 'Save All Marks'}
        </button>
      </div>

      {students.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl py-14 text-center text-gray-400">
          <p className="text-sm">No students found in this batch</p>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="sticky left-0 bg-gray-50 text-left px-4 py-3 text-xs font-semibold
                                  text-gray-500 uppercase tracking-wide whitespace-nowrap">
                    Student
                  </th>
                  {subjects.map(sub => (
                    <th key={sub.subject_id}
                        className="text-center px-3 py-3 text-xs font-semibold text-gray-500
                                   uppercase tracking-wide whitespace-nowrap">
                      {sub.subject_name}
                      <span className="block font-normal normal-case text-gray-400">
                        /{sub.max_marks}
                      </span>
                    </th>
                  ))}
                  <th className="text-center px-3 py-3 text-xs font-semibold text-gray-500
                                 uppercase tracking-wide">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {students.map(student => {
                  const total = subjects.reduce((sum, sub) => {
                    const v = parseFloat(student.marks[sub.subject_id] ?? '')
                    return isNaN(v) ? sum : sum + v
                  }, 0)
                  const maxTotal = subjects.reduce((s, sub) => s + sub.max_marks, 0)
                  const isSaved  = saved.has(student.id)
                  return (
                    <tr key={student.id} className="hover:bg-gray-50">
                      <td className="sticky left-0 bg-white px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          {isSaved && <span className="text-green-500" title="Marks saved">✓</span>}
                          <div>
                            <p className="font-medium text-gray-900">{student.name}</p>
                            {student.roll_number && (
                              <p className="text-xs text-gray-400">{student.roll_number}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      {subjects.map(sub => (
                        <td key={sub.subject_id} className="px-3 py-2 text-center">
                          <input
                            type="number"
                            min={0}
                            max={sub.max_marks}
                            step={0.5}
                            value={student.marks[sub.subject_id] ?? ''}
                            onChange={e => handleInput(student.id, sub.subject_id, e.target.value)}
                            className="w-16 text-center border border-gray-200 rounded-lg px-2 py-1
                                       text-sm tabular-nums focus:outline-none focus:ring-2
                                       focus:ring-teal-500 focus:border-transparent"
                            placeholder="—"
                          />
                        </td>
                      ))}
                      <td className="px-3 py-2 text-center tabular-nums font-semibold text-gray-800">
                        {total}/{maxTotal}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}