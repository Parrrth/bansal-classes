// app/dashboard/admin/exams/page.tsx
'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type Batch   = { id: string; name: string }
type Subject = { id: string; name: string; code: string | null }
type Exam    = { id: string; name: string; batch_id: string; subject_id: string | null; date: string; max_marks: number | null }
type ExamSubjectRow = { id: string; exam_id: string; subject_id: string; max_marks: number; subject_name?: string }
type Student = { id: string; name: string; student_code: string | null }

const EMPTY_EXAM = { name: '', batch_id: '', date: '', max_marks: '' }
type View = 'list' | 'detail' | 'marks'

export default function ExamsPage() {
  const [batches, setBatches]     = useState<Batch[]>([])
  const [subjects, setSubjects]   = useState<Subject[]>([])
  const [exams, setExams]         = useState<Exam[]>([])
  const [filterBatch, setFilterBatch] = useState('')
  const [view, setView]           = useState<View>('list')
  const [selExam, setSelExam]     = useState<Exam | null>(null)
  const [examSubjects, setExamSubjects] = useState<ExamSubjectRow[]>([])
  const [students, setStudents]   = useState<Student[]>([])
  const [selExamSubject, setSelExamSubject] = useState<ExamSubjectRow | null>(null)
  const [marksMap, setMarksMap]   = useState<Record<string, number | null>>({})
  const [absentSet, setAbsentSet] = useState<Set<string>>(new Set())
  const [showExamForm, setShowExamForm] = useState(false)
  const [editExam, setEditExam]   = useState<Exam | null>(null)
  const [examForm, setExamForm]   = useState(EMPTY_EXAM)
  const [newSubjectId, setNewSubjectId] = useState('')
  const [newSubjectMax, setNewSubjectMax] = useState('100')
  const [showSubjectForm, setShowSubjectForm] = useState(false)
  const [saving, setSaving]       = useState(false)
  const [savingMarks, setSavingMarks] = useState(false)
  const [error, setError]         = useState('')
  const [success, setSuccess]     = useState('')

  useEffect(() => {
    Promise.all([
      supabase.from('batches').select('id,name').eq('is_active', true).order('name'),
      supabase.from('subjects').select('id,name,code').order('name'),
    ]).then(([{ data: b }, { data: s }]) => {
      setBatches(b ?? [])
      setSubjects(s ?? [])
    })
  }, [])

  const loadExams = useCallback(async () => {
    let q = supabase.from('exams').select('*').order('date', { ascending: false })
    if (filterBatch) q = q.eq('batch_id', filterBatch)
    const { data } = await q
    setExams(data ?? [])
  }, [filterBatch])

  useEffect(() => { loadExams() }, [loadExams])

  async function openExam(exam: Exam) {
    setSelExam(exam); setError(''); setSuccess('')
    const [{ data: es }, { data: stds }] = await Promise.all([
      supabase.from('exam_subjects').select('id,exam_id,subject_id,max_marks').eq('exam_id', exam.id),
      supabase.from('students').select('id,name,student_code').eq('batch_id', exam.batch_id).eq('is_active', true).order('name'),
    ])
    const rows = (es ?? []).map(row => ({
      ...row,
      subject_name: subjects.find(s => s.id === row.subject_id)?.name ?? '—',
    }))
    setExamSubjects(rows)
    setStudents(stds ?? [])
    setView('detail')
  }

  async function openMarkEntry(es: ExamSubjectRow) {
    setSelExamSubject(es); setError(''); setSuccess('')
    const { data } = await supabase
      .from('marks')
      .select('student_id,marks_obtained')
      .eq('exam_id', es.exam_id)
      .eq('subject_id', es.subject_id)
    const map: Record<string, number | null> = {}
    const absent = new Set<string>()
    for (const r of data ?? []) {
      if (r.marks_obtained === null) absent.add(r.student_id)
      else map[r.student_id] = r.marks_obtained
    }
    setMarksMap(map)
    setAbsentSet(absent)
    setView('marks')
  }

  async function saveExam() {
    setSaving(true); setError('')
    if (!examForm.name || !examForm.batch_id || !examForm.date) {
      setError('Name, batch and date are required'); setSaving(false); return
    }
    const payload = {
      name: examForm.name,
      batch_id: examForm.batch_id,
      date: examForm.date,
      max_marks: examForm.max_marks ? Number(examForm.max_marks) : null,
    }
    const res = await fetch('/api/admin/manage-exams', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editExam
        ? { action: 'update', examId: editExam.id, exam: payload }
        : { action: 'create', exam: payload }),
    })
    const json = await res.json()
    if (!res.ok) { setError(json.error ?? 'Failed'); setSaving(false); return }
    setSuccess(editExam ? 'Exam updated!' : 'Exam created!')
    setShowExamForm(false); setEditExam(null); setExamForm(EMPTY_EXAM)
    await loadExams()
    setSaving(false)
  }

  async function deleteExam(id: string) {
    if (!confirm('Delete this exam and all its marks?')) return
    const res = await fetch('/api/admin/manage-exams', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete', examId: id }),
    })
    if (!res.ok) { setError('Delete failed'); return }
    await loadExams(); setSuccess('Exam deleted.')
  }

  async function addSubject() {
    if (!newSubjectId || !selExam) return
    setSaving(true); setError('')
    const res = await fetch('/api/admin/manage-exam-subjects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'create',
        subject: { exam_id: selExam.id, subject_id: newSubjectId, max_marks: Number(newSubjectMax) || 100 },
      }),
    })
    const json = await res.json()
    if (!res.ok) { setError(json.error ?? 'Failed to add subject'); setSaving(false); return }
    setShowSubjectForm(false); setNewSubjectId(''); setNewSubjectMax('100')
    await openExam(selExam); setSaving(false)
  }

  async function removeSubject(esId: string) {
    if (!confirm('Remove this subject and all its marks?')) return
    const res = await fetch('/api/admin/manage-exam-subjects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete', subjectId: esId }),
    })
    if (!res.ok) { setError('Failed to remove subject'); return }
    if (selExam) await openExam(selExam)
  }

  async function saveMarks() {
    if (!selExamSubject) return
    setSavingMarks(true); setError('')
    const marksArr = students.map(s => ({
      studentId: s.id,
      marksObtained: marksMap[s.id] ?? null,
      isAbsent: absentSet.has(s.id),
    }))
    const res = await fetch('/api/admin/manage-marks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        examId: selExamSubject.exam_id,
        subjectId: selExamSubject.subject_id,
        marks: marksArr,
      }),
    })
    const json = await res.json()
    if (!res.ok) { setError(json.error ?? 'Failed to save marks'); setSavingMarks(false); return }
    setSuccess(`Saved marks for ${marksArr.length} students.`)
    setSavingMarks(false)
  }

  // ── MARKS VIEW ────────────────────────────────────────────
  if (view === 'marks' && selExamSubject) {
    return (
      <div className="p-6 max-w-3xl mx-auto">
        <button onClick={() => setView('detail')} className="text-sm text-blue-600 hover:underline mb-4 block">← Back to exam</button>
        <h1 className="text-2xl font-bold mb-1">Enter Marks</h1>
        <p className="text-gray-500 mb-4 text-sm">{selExam?.name} — {selExamSubject.subject_name} (Max: {selExamSubject.max_marks})</p>
        {error   && <div className="bg-red-50 text-red-700 px-4 py-2 rounded mb-4 text-sm">{error}</div>}
        {success && <div className="bg-green-50 text-green-700 px-4 py-2 rounded mb-4 text-sm">{success}</div>}
        <table className="w-full text-sm border rounded overflow-hidden mb-4">
          <thead className="bg-gray-100">
            <tr>
              <th className="text-left p-3">Student</th>
              <th className="text-left p-3">Code</th>
              <th className="text-center p-3">Absent</th>
              <th className="text-right p-3">Marks / {selExamSubject.max_marks}</th>
            </tr>
          </thead>
          <tbody>
            {students.map(s => (
              <tr key={s.id} className="border-t hover:bg-gray-50">
                <td className="p-3">{s.name ?? '—'}</td>
                <td className="p-3 text-gray-400">{s.student_code ?? '—'}</td>
                <td className="p-3 text-center">
                  <input type="checkbox" checked={absentSet.has(s.id)}
                    onChange={e => {
                      const next = new Set(absentSet)
                      e.target.checked ? next.add(s.id) : next.delete(s.id)
                      setAbsentSet(next)
                    }}
                  />
                </td>
                <td className="p-3 text-right">
                  <input type="number" min={0} max={selExamSubject.max_marks}
                    disabled={absentSet.has(s.id)}
                    value={absentSet.has(s.id) ? '' : (marksMap[s.id] ?? '')}
                    onChange={e => setMarksMap(prev => ({ ...prev, [s.id]: e.target.value === '' ? null : Number(e.target.value) }))}
                    className="w-24 border rounded px-2 py-1 text-right disabled:opacity-40"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <button onClick={saveMarks} disabled={savingMarks}
          className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 disabled:opacity-50">
          {savingMarks ? 'Saving…' : 'Save All Marks'}
        </button>
      </div>
    )
  }

  // ── DETAIL VIEW ───────────────────────────────────────────
  if (view === 'detail' && selExam) {
    return (
      <div className="p-6 max-w-3xl mx-auto">
        <button onClick={() => { setView('list'); setSelExam(null) }} className="text-sm text-blue-600 hover:underline mb-4 block">← Back to exams</button>
        <h1 className="text-2xl font-bold mb-1">{selExam.name}</h1>
        <p className="text-gray-500 text-sm mb-4">{batches.find(b => b.id === selExam.batch_id)?.name ?? '—'} · {selExam.date}</p>
        {error   && <div className="bg-red-50 text-red-700 px-4 py-2 rounded mb-4 text-sm">{error}</div>}
        {success && <div className="bg-green-50 text-green-700 px-4 py-2 rounded mb-4 text-sm">{success}</div>}
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-semibold text-gray-700">Subjects</h2>
          <button onClick={() => setShowSubjectForm(v => !v)} className="text-sm text-blue-600 hover:underline">+ Add Subject</button>
        </div>
        {showSubjectForm && (
          <div className="bg-gray-50 border rounded p-4 mb-4 flex gap-3 items-end flex-wrap">
            <div>
              <label className="text-xs text-gray-500 block mb-1">Subject</label>
              <select value={newSubjectId} onChange={e => setNewSubjectId(e.target.value)} className="border rounded px-3 py-2 text-sm">
                <option value="">Select subject…</option>
                {subjects.filter(s => !examSubjects.some(es => es.subject_id === s.id))
                  .map(s => <option key={s.id} value={s.id}>{s.name}{s.code ? ` (${s.code})` : ''}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-gray-500 block mb-1">Max Marks</label>
              <input type="number" value={newSubjectMax} onChange={e => setNewSubjectMax(e.target.value)} className="border rounded px-3 py-2 text-sm w-24" />
            </div>
            <button onClick={addSubject} disabled={saving || !newSubjectId}
              className="bg-blue-600 text-white px-4 py-2 rounded text-sm disabled:opacity-50">
              {saving ? '…' : 'Add'}
            </button>
          </div>
        )}
        {examSubjects.length === 0
          ? <p className="text-gray-400 text-sm italic">No subjects added yet.</p>
          : (
            <table className="w-full text-sm border rounded overflow-hidden mb-6">
              <thead className="bg-gray-100">
                <tr>
                  <th className="text-left p-3">Subject</th>
                  <th className="text-right p-3">Max Marks</th>
                  <th className="text-right p-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {examSubjects.map(es => (
                  <tr key={es.id} className="border-t hover:bg-gray-50">
                    <td className="p-3">{es.subject_name}</td>
                    <td className="p-3 text-right">{es.max_marks}</td>
                    <td className="p-3 text-right space-x-2">
                      <button onClick={() => openMarkEntry(es)} className="text-blue-600 hover:underline text-xs">Enter Marks</button>
                      <button onClick={() => removeSubject(es.id)} className="text-red-500 hover:underline text-xs">Remove</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        }
        <div>
          <h2 className="font-semibold text-gray-700 mb-1">Students ({students.length})</h2>
          {students.length === 0
            ? <p className="text-gray-400 text-sm italic">No active students in this batch.</p>
            : <p className="text-gray-500 text-sm">{students.map(s => s.name).join(', ')}</p>
          }
        </div>
      </div>
    )
  }

  // ── LIST VIEW ─────────────────────────────────────────────
  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Exams</h1>
        <button onClick={() => { setShowExamForm(true); setEditExam(null); setExamForm(EMPTY_EXAM) }}
          className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700">
          + New Exam
        </button>
      </div>
      {error   && <div className="bg-red-50 text-red-700 px-4 py-2 rounded mb-4 text-sm">{error}</div>}
      {success && <div className="bg-green-50 text-green-700 px-4 py-2 rounded mb-4 text-sm">{success}</div>}
      <div className="mb-4">
        <select value={filterBatch} onChange={e => setFilterBatch(e.target.value)} className="border rounded px-3 py-2 text-sm">
          <option value="">All batches</option>
          {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </div>
      {showExamForm && (
        <div className="bg-gray-50 border rounded p-5 mb-6">
          <h2 className="font-semibold mb-4">{editExam ? 'Edit Exam' : 'New Exam'}</h2>
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <label className="text-xs text-gray-500 block mb-1">Exam Name *</label>
              <input value={examForm.name} onChange={e => setExamForm(f => ({ ...f, name: e.target.value }))}
                className="border rounded px-3 py-2 text-sm w-full" placeholder="e.g. Unit Test 1" />
            </div>
            <div>
              <label className="text-xs text-gray-500 block mb-1">Batch *</label>
              <select value={examForm.batch_id} onChange={e => setExamForm(f => ({ ...f, batch_id: e.target.value }))}
                className="border rounded px-3 py-2 text-sm w-full">
                <option value="">Select batch…</option>
                {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-gray-500 block mb-1">Date *</label>
              <input type="date" value={examForm.date} onChange={e => setExamForm(f => ({ ...f, date: e.target.value }))}
                className="border rounded px-3 py-2 text-sm w-full" />
            </div>
            <div>
              <label className="text-xs text-gray-500 block mb-1">Overall Max Marks (optional)</label>
              <input type="number" value={examForm.max_marks} onChange={e => setExamForm(f => ({ ...f, max_marks: e.target.value }))}
                className="border rounded px-3 py-2 text-sm w-full" placeholder="e.g. 100" />
            </div>
          </div>
          <div className="flex gap-3">
            <button onClick={saveExam} disabled={saving}
              className="bg-blue-600 text-white px-5 py-2 rounded text-sm hover:bg-blue-700 disabled:opacity-50">
              {saving ? 'Saving…' : (editExam ? 'Update Exam' : 'Create Exam')}
            </button>
            <button onClick={() => { setShowExamForm(false); setEditExam(null) }}
              className="border px-5 py-2 rounded text-sm hover:bg-gray-100">Cancel</button>
          </div>
        </div>
      )}
      {exams.length === 0
        ? <p className="text-gray-400 italic text-sm">No exams found. Create one above.</p>
        : (
          <table className="w-full text-sm border rounded overflow-hidden">
            <thead className="bg-gray-100">
              <tr>
                <th className="text-left p-3">Name</th>
                <th className="text-left p-3">Batch</th>
                <th className="text-left p-3">Date</th>
                <th className="text-right p-3">Max Marks</th>
                <th className="text-right p-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {exams.map(exam => (
                <tr key={exam.id} className="border-t hover:bg-gray-50">
                  <td className="p-3 font-medium">{exam.name}</td>
                  <td className="p-3 text-gray-500">{batches.find(b => b.id === exam.batch_id)?.name ?? '—'}</td>
                  <td className="p-3 text-gray-500">{exam.date}</td>
                  <td className="p-3 text-right text-gray-500">{exam.max_marks ?? '—'}</td>
                  <td className="p-3 text-right space-x-3">
                    <button onClick={() => openExam(exam)} className="text-blue-600 hover:underline text-xs">Open</button>
                    <button onClick={() => {
                      setEditExam(exam)
                      setExamForm({ name: exam.name, batch_id: exam.batch_id, date: exam.date, max_marks: exam.max_marks?.toString() ?? '' })
                      setShowExamForm(true)
                    }} className="text-gray-600 hover:underline text-xs">Edit</button>
                    <button onClick={() => deleteExam(exam.id)} className="text-red-500 hover:underline text-xs">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )
      }
    </div>
  )
}