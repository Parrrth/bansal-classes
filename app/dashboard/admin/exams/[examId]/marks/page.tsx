// app/dashboard/admin/exams/[examId]/marks/page.tsx
// One sheet for the whole exam: every student against every subject.
// Saving goes through /api/admin/manage-marks, which resolves the tenant
// server-side; only cells that were changed are sent.
'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type Subject = { subject_id: string; name: string; max_marks: number }
type Student = { id: string; name: string; code: string | null }
type Cells   = Record<string, string> // "studentId:subjectId" -> '' | 'A' | number as typed

const ABSENT = 'A'
const cellKey = (studentId: string, subjectId: string) => `${studentId}:${subjectId}`

function cellError(value: string, max: number) {
  if (value === '' || value === ABSENT) return null
  const n = Number(value)
  if (Number.isNaN(n)) return 'Enter a number, or A for absent'
  if (n < 0) return 'Cannot be negative'
  return n > max ? `More than ${max}` : null
}

export default function MarksSheetPage() {
  const { examId } = useParams<{ examId: string }>()

  const [examName, setExamName] = useState('')
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [cells,    setCells]    = useState<Cells>({})
  const [saved,    setSaved]    = useState<Cells>({})
  const [search,   setSearch]   = useState('')
  const [loading,  setLoading]  = useState(true)
  const [saving,   setSaving]   = useState(false)
  const [msg,      setMsg]      = useState<{ ok: boolean; text: string } | null>(null)

  const load = useCallback(async () => {
    const { data: exam, error: examError } = await supabase
      .from('exams').select('id, name, batch_id').eq('id', examId).maybeSingle()
    if (!exam) {
      setMsg({ ok: false, text: examError?.message ?? 'Exam not found.' })
      setLoading(false)
      return
    }

    const [es, st] = await Promise.all([
      supabase.from('exam_subjects').select('subject_id, max_marks, subjects(name)').eq('exam_id', examId),
      supabase.from('students').select('id, name, student_code').eq('batch_id', exam.batch_id).eq('is_active', true).order('name'),
    ])
    const subjectList = ((es.data ?? []) as unknown as { subject_id: string; max_marks: number; subjects: { name: string } | null }[])
      .map(r => ({ subject_id: r.subject_id, name: r.subjects?.name ?? '—', max_marks: Number(r.max_marks) }))
      .sort((a, b) => a.name.localeCompare(b.name))

    // One request per subject keeps each well under the 1000-row limit
    const marks = await Promise.all(subjectList.map(s =>
      supabase.from('marks').select('student_id, subject_id, marks_obtained, is_absent').eq('exam_id', examId).eq('subject_id', s.subject_id)))

    const failed = [es, st, ...marks].find(r => r.error)
    if (failed?.error) {
      // Never show a blank sheet for marks that exist but failed to load
      setMsg({ ok: false, text: `Could not load the marks: ${failed.error.message}` })
      setLoading(false)
      return
    }

    const loaded: Cells = {}
    marks.forEach(r => (r.data ?? []).forEach(m => {
      loaded[cellKey(m.student_id, m.subject_id)] = m.is_absent ? ABSENT : String(m.marks_obtained)
    }))
    setExamName(exam.name)
    setSubjects(subjectList)
    setStudents((st.data ?? []).map(s => ({ id: s.id, name: s.name ?? '—', code: s.student_code })))
    setCells(loaded)
    setSaved(loaded)
    setLoading(false)
  }, [examId])

  useEffect(() => { load() }, [load])

  const dirty = useMemo(
    () => students.flatMap(st => subjects.map(su => cellKey(st.id, su.subject_id)))
      .filter(k => (cells[k] ?? '') !== (saved[k] ?? '')),
    [students, subjects, cells, saved],
  )

  useEffect(() => {
    if (dirty.length === 0) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty.length])

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    return q ? students.filter(s => s.name.toLowerCase().includes(q) || s.code?.toLowerCase().includes(q)) : students
  }, [students, search])

  function setCell(studentId: string, subjectId: string, raw: string) {
    const value = raw.trim().toUpperCase().startsWith('A') ? ABSENT : raw.trim()
    setCells(prev => ({ ...prev, [cellKey(studentId, subjectId)]: value }))
    setMsg(null)
  }

  // Enter and the up/down arrows move through a subject, like a spreadsheet
  function move(e: React.KeyboardEvent<HTMLInputElement>, row: number, col: number) {
    const step = e.key === 'ArrowUp' || (e.key === 'Enter' && e.shiftKey) ? -1
      : e.key === 'ArrowDown' || e.key === 'Enter' ? 1 : 0
    if (!step) return
    e.preventDefault()
    const next = document.getElementById(`cell-${row + step}-${col}`) as HTMLInputElement | null
    next?.focus()
    next?.select()
  }

  function markAbsent(studentId: string) {
    const allAbsent = subjects.every(s => cells[cellKey(studentId, s.subject_id)] === ABSENT)
    setCells(prev => {
      const next = { ...prev }
      subjects.forEach(s => { next[cellKey(studentId, s.subject_id)] = allAbsent ? '' : ABSENT })
      return next
    })
    setMsg(null)
  }

  async function save() {
    for (const st of students) {
      for (const su of subjects) {
        const problem = cellError(cells[cellKey(st.id, su.subject_id)] ?? '', su.max_marks)
        if (problem) { setMsg({ ok: false, text: `${st.name}, ${su.name}: ${problem}.` }); return }
      }
    }
    setSaving(true)
    setMsg(null)
    const changed = new Set(dirty)
    try {
      for (const su of subjects) {
        const rows = students.filter(st => changed.has(cellKey(st.id, su.subject_id)))
        if (rows.length === 0) continue
        const value = (st: Student) => cells[cellKey(st.id, su.subject_id)] ?? ''
        const res = await fetch('/api/admin/manage-marks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            examId,
            subjectId: su.subject_id,
            marks: rows.map(st => ({
              studentId: st.id,
              marksObtained: value(st) === ABSENT || value(st) === '' ? null : Number(value(st)),
              isAbsent: value(st) === ABSENT,
            })),
          }),
        })
        const json = await res.json()
        if (!res.ok) throw new Error(`${su.name}: ${json.error ?? 'could not be saved'}`)
        // Subjects already saved stay saved even if a later one fails
        setSaved(prev => ({ ...prev, ...Object.fromEntries(rows.map(st => [cellKey(st.id, su.subject_id), value(st)])) }))
      }
      setMsg({ ok: true, text: 'Marks saved.' })
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Failed to save marks.' })
    } finally {
      setSaving(false)
    }
  }

  const back = `/dashboard/admin/exams?exam=${examId}`
  const maxTotal = subjects.reduce((s, su) => s + su.max_marks, 0)

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto space-y-4">
        <div className="h-8 w-64 bg-gray-100 rounded animate-pulse" />
        <div className="h-80 bg-white rounded-xl border border-gray-100 animate-pulse" />
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <Link href={back} className="text-sm text-blue-600 hover:underline"
        onClick={e => { if (dirty.length && !confirm('Leave without saving your changes?')) e.preventDefault() }}>
        ← Back to exam
      </Link>
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Enter Marks</h1>
          <p className="text-sm text-gray-500 mt-0.5">{examName}</p>
        </div>
        <div className="flex items-center gap-3">
          {dirty.length > 0 && <span className="text-xs text-amber-700">{dirty.length} unsaved</span>}
          <button onClick={save} disabled={saving || dirty.length === 0}
            className="px-5 py-2 bg-teal-600 text-white text-sm font-semibold rounded-lg hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed transition">
            {saving ? 'Saving…' : 'Save marks'}
          </button>
        </div>
      </div>

      {msg && (
        <div role="status" className={`px-4 py-3 rounded-lg text-sm border ${
          msg.ok ? 'bg-green-50 text-green-700 border-green-100' : 'bg-red-50 text-red-700 border-red-100'}`}>{msg.text}</div>
      )}

      {subjects.length === 0 || students.length === 0 ? (
        !msg && (
          <div className="bg-white border border-gray-200 rounded-xl py-14 text-center text-sm text-gray-500">
            {subjects.length === 0 ? 'This exam has no subjects yet. Go back and add one first.' : 'No active students in this batch.'}
          </div>
        )
      ) : (
        <>
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Find a student…" aria-label="Find a student"
              className="w-full sm:w-64 px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500" />
            <p className="text-xs text-gray-500">Type <strong>A</strong> for absent. Press Enter to move to the next student.</p>
          </div>
          <div className="bg-white border border-gray-200 rounded-xl overflow-auto max-h-[70vh]">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs font-semibold text-gray-600">
                  <th className="sticky left-0 top-0 z-20 bg-gray-50 text-left px-4 py-3 border-b border-gray-200">Student</th>
                  {subjects.map(su => {
                    const entered = students.filter(st => (cells[cellKey(st.id, su.subject_id)] ?? '') !== '').length
                    return (
                      <th key={su.subject_id} className="sticky top-0 z-10 bg-gray-50 text-center px-3 py-3 border-b border-gray-200 whitespace-nowrap">
                        {su.name} <span className="font-normal text-gray-500">/ {su.max_marks}</span>
                        <span className={`block font-normal ${entered === students.length ? 'text-green-700' : 'text-gray-500'}`}>
                          {entered} of {students.length}
                        </span>
                      </th>
                    )
                  })}
                  <th className="sticky top-0 z-10 bg-gray-50 text-right px-3 py-3 border-b border-gray-200">Total</th>
                  <th className="sticky top-0 z-10 bg-gray-50 px-3 py-3 border-b border-gray-200"><span className="sr-only">Absent</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {visible.map((st, row) => {
                  const values = subjects.map(su => cells[cellKey(st.id, su.subject_id)] ?? '')
                  const total  = values.reduce((s, v) => s + (Number(v) || 0), 0)
                  const absent = values.every(v => v === ABSENT)
                  return (
                    <tr key={st.id}>
                      <td className="sticky left-0 z-[1] bg-white px-4 py-2 min-w-[9rem]">
                        <p className="font-medium text-gray-900">{st.name}</p>
                        {st.code && <p className="text-xs text-gray-500">{st.code}</p>}
                      </td>
                      {subjects.map((su, col) => {
                        const key = cellKey(st.id, su.subject_id)
                        const value = cells[key] ?? ''
                        const problem = cellError(value, su.max_marks)
                        const changed = value !== (saved[key] ?? '')
                        return (
                          <td key={su.subject_id} className="px-3 py-2 text-center">
                            <input id={`cell-${row}-${col}`} value={value} inputMode="text" autoComplete="off"
                              aria-label={`${su.name} marks for ${st.name}`} aria-invalid={!!problem} title={problem ?? undefined}
                              onChange={e => setCell(st.id, su.subject_id, e.target.value)}
                              onKeyDown={e => move(e, row, col)} onFocus={e => e.target.select()}
                              className={`w-16 text-center border rounded-lg px-2 py-1.5 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500 ${
                                problem ? 'border-red-400 bg-red-50 text-red-700'
                                  : changed ? 'border-amber-400 bg-amber-50'
                                  : value === ABSENT ? 'border-gray-200 bg-gray-100 text-gray-600' : 'border-gray-300'}`} />
                            {problem && <p className="text-xs text-red-600 mt-0.5">{problem}</p>}
                          </td>
                        )
                      })}
                      <td className="px-3 py-2 text-right tabular-nums font-semibold text-gray-800 whitespace-nowrap">
                        {absent ? 'Absent' : `${total} / ${maxTotal}`}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button onClick={() => markAbsent(st.id)} className="text-xs text-gray-600 hover:text-gray-900 whitespace-nowrap underline">
                          {absent ? 'Undo absent' : 'Mark absent'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {visible.length === 0 && <p className="py-8 text-center text-sm text-gray-500">No student matches “{search}”.</p>}
          </div>
        </>
      )}
    </div>
  )
}
