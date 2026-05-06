// app/dashboard/admin/exams/page.tsx
// Schema-aligned: exams(name,date,batch_id,max_marks) + exam_subjects(exam_id,subject_id,max_marks) + marks(exam_id,subject_id,student_id,marks_obtained)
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
    // Join subject names
    const rows = (es ?? []).map(row => ({
      ...row,
      subject_name: subjects.find(s => s.id === row.subject_id)?.name ?? '—',
    }))
    setExamSubjects(rows)
    setStudents(stds ?? [])
    setView('detail')
  }

  async function openMarkEntry(es: ExamSubjectRow) {
    setSelExamSubject(es)
    const init: Record<string, number | null> = {}
    students.forEach(s => { init[s.id] = null })
    const absent = new Set<string>()
    // Load existing
    const { data } = await supabase.from('marks')
      .select('student_id,marks_obtained')
      .eq('exam_id', selExam!.id)
      .eq('subject_id', es.subject_id)
    ;(data ?? []).forEach(m => {
      if (m.marks_obtained === null) { absent.add(m.student_id); init[m.student_id] = null }
      else { init[m.student_id] = m.marks_obtained }
    })
    setMarksMap(init)
    setAbsentSet(absent)
    setView('marks')
  }

  async function handleSaveExam() {
    if (!examForm.name.trim() || !examForm.batch_id || !examForm.date) { setError('Name, batch and date are required.'); return }
    setSaving(true); setError('')
    const payload = {
      name: examForm.name.trim(), batch_id: examForm.batch_id, date: examForm.date,
      max_marks: examForm.max_marks ? parseInt(examForm.max_marks) : null,
    }
    const res = await fetch('/api/admin/manage-exams', {
      method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editExam ? { action: 'update', examId: editExam.id, exam: payload } : { action: 'create', exam: payload }),
    })
    const r = await res.json()
    if (!res.ok) { setError(r.error); setSaving(false); return }
    setShowExamForm(false)
    setSuccess(editExam ? 'Exam updated.' : 'Exam created.')
    setTimeout(() => setSuccess(''), 3000)
    loadExams(); setSaving(false)
  }

  async function handleDeleteExam(examId: string) {
    if (!confirm('Delete this exam and all its marks?')) return
    await fetch('/api/admin/manage-exams', {
      method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete', examId }),
    })
    setView('list'); setSelExam(null); loadExams()
  }

  async function handleAddSubject() {
    if (!newSubjectId) { setError('Please select a subject.'); return }
    setSaving(true); setError('')
    const res = await fetch('/api/admin/manage-exam-subjects', {
      method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'create', subject: {
        exam_id: selExam!.id, subject_id: newSubjectId, max_marks: parseInt(newSubjectMax) || 100,
      }}),
    })
    const r = await res.json()
    if (!res.ok) { setError(r.error); setSaving(false); return }
    setShowSubjectForm(false); setNewSubjectId(''); setNewSubjectMax('100')
    // reload
    const { data: es } = await supabase.from('exam_subjects').select('id,exam_id,subject_id,max_marks').eq('exam_id', selExam!.id)
    setExamSubjects((es ?? []).map(row => ({ ...row, subject_name: subjects.find(s => s.id === row.subject_id)?.name ?? '—' })))
    setSaving(false)
  }

  async function handleDeleteSubject(esId: string) {
    if (!confirm('Delete this subject and its marks?')) return
    await fetch('/api/admin/manage-exam-subjects', {
      method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete', subjectId: esId }),
    })
    const { data: es } = await supabase.from('exam_subjects').select('id,exam_id,subject_id,max_marks').eq('exam_id', selExam!.id)
    setExamSubjects((es ?? []).map(row => ({ ...row, subject_name: subjects.find(s => s.id === row.subject_id)?.name ?? '—' })))
  }

  async function handleSaveMarks() {
    if (!selExam || !selExamSubject) return
    setSavingMarks(true); setError('')
    const marks = students.map(s => ({
      studentId: s.id,
      marksObtained: absentSet.has(s.id) ? null : (marksMap[s.id] ?? null),
      isAbsent: absentSet.has(s.id),
    }))
    const res = await fetch('/api/admin/manage-marks', {
      method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ examId: selExam.id, subjectId: selExamSubject.subject_id, marks }),
    })
    const r = await res.json()
    if (!res.ok) { setError(r.error); setSavingMarks(false); return }
    setSuccess(`Marks saved for ${r.count} students.`)
    setTimeout(() => setSuccess(''), 4000)
    setSavingMarks(false)
  }

  const batchName = (id: string) => batches.find(b => b.id === id)?.name ?? '—'
  const addedSubjectIds = new Set(examSubjects.map(e => e.subject_id))

  // ── MARKS ENTRY ───────────────────────────────────────────
  if (view === 'marks' && selExam && selExamSubject) {
    return (
      <div className="space-y-5 max-w-3xl mx-auto">
        <div className="flex items-center gap-2 text-sm text-gray-500">
          <button onClick={() => setView('detail')} className="text-blue-600 hover:underline">← {selExam.name}</button>
          <span>/</span>
          <span className="font-medium text-gray-700">{selExamSubject.subject_name}</span>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl px-5 py-4 flex items-center justify-between">
          <div>
            <p className="font-bold text-gray-900">{selExamSubject.subject_name}</p>
            <p className="text-sm text-gray-500">Max: {selExamSubject.max_marks} marks</p>
          </div>
          <p className="text-sm text-gray-400">{students.length} students</p>
        </div>

        {error && <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">{error}</div>}
        {success && <div className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-4 py-3">✅ {success}</div>}

        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="grid grid-cols-12 px-5 py-3 bg-gray-50 border-b border-gray-100 text-xs font-semibold text-gray-500 uppercase tracking-wide">
            <span className="col-span-1">#</span>
            <span className="col-span-5">Student</span>
            <span className="col-span-3 text-center">Marks /{selExamSubject.max_marks}</span>
            <span className="col-span-3 text-center">Absent</span>
          </div>
          <div className="divide-y divide-gray-50">
            {students.map((s, i) => (
              <div key={s.id} className={`grid grid-cols-12 items-center px-5 py-3 ${absentSet.has(s.id) ? 'bg-red-50/40' : ''}`}>
                <span className="col-span-1 text-xs text-gray-400 tabular-nums">{i + 1}</span>
                <div className="col-span-5">
                  <p className="text-sm font-medium text-gray-900">{s.name}</p>
                  {s.student_code && <p className="text-xs text-gray-400">{s.student_code}</p>}
                </div>
                <div className="col-span-3 flex justify-center">
                  <input
                    type="number" min={0} max={selExamSubject.max_marks}
                    value={marksMap[s.id] ?? ''}
                    disabled={absentSet.has(s.id)}
                    onChange={e => setMarksMap(p => ({ ...p, [s.id]: e.target.value === '' ? null : parseFloat(e.target.value) }))}
                    className="w-20 text-center px-2 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 disabled:text-gray-300 tabular-nums"
                  />
                </div>
                <div className="col-span-3 flex justify-center">
                  <input type="checkbox"
                    checked={absentSet.has(s.id)}
                    onChange={e => {
                      const next = new Set(absentSet)
                      if (e.target.checked) next.add(s.id); else next.delete(s.id)
                      setAbsentSet(next)
                    }}
                    className="h-4 w-4 rounded border-gray-300 text-red-500"
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="px-5 py-4 border-t border-gray-100 bg-gray-50 flex justify-end">
            <button onClick={handleSaveMarks} disabled={savingMarks}
              className="px-6 py-2.5 bg-blue-700 hover:bg-blue-800 text-white font-semibold text-sm rounded-lg transition disabled:opacity-60">
              {savingMarks ? 'Saving…' : 'Save Marks'}
            </button>
          </div>
        </div>
      </div>
    )
  }

  // ── DETAIL VIEW ───────────────────────────────────────────
  if (view === 'detail' && selExam) {
    return (
      <div className="space-y-5 max-w-3xl mx-auto">
        <button onClick={() => { setView('list'); setSelExam(null) }} className="text-sm text-blue-600 hover:underline">← All Exams</button>

        <div className="bg-white border border-gray-200 rounded-xl px-6 py-5 flex items-start justify-between">
          <div>
            <p className="text-lg font-bold text-gray-900">{selExam.name}</p>
            <p className="text-sm text-gray-500 mt-1">
              {batchName(selExam.batch_id)} · {new Date(selExam.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
              {selExam.max_marks && <span className="ml-2 text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">Total: {selExam.max_marks}</span>}
            </p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => { setEditExam(selExam); setExamForm({ name: selExam.name, batch_id: selExam.batch_id, date: selExam.date, max_marks: selExam.max_marks?.toString() ?? '' }); setShowExamForm(true); setView('list') }}
              className="text-xs text-blue-600 border border-blue-200 px-3 py-1.5 rounded-lg">Edit</button>
            <button onClick={() => handleDeleteExam(selExam.id)}
              className="text-xs text-red-500 border border-red-200 px-3 py-1.5 rounded-lg">Delete</button>
          </div>
        </div>

        {error && <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">{error}</div>}

        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
            <p className="text-sm font-semibold text-gray-700">Subjects ({examSubjects.length})</p>
            <button onClick={() => { setShowSubjectForm(true); setError('') }}
              className="text-xs text-blue-600 border border-blue-200 px-3 py-1.5 rounded-lg hover:bg-blue-50 transition">
              + Add Subject
            </button>
          </div>

          {showSubjectForm && (
            <div className="px-5 py-4 border-b border-gray-100 bg-blue-50/20">
              <div className="grid sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-gray-600 mb-1">Subject *</label>
                  <select value={newSubjectId} onChange={e => setNewSubjectId(e.target.value)} className={INPUT}>
                    <option value="">Select subject…</option>
                    {subjects.filter(s => !addedSubjectIds.has(s.id)).map(s => (
                      <option key={s.id} value={s.id}>{s.name}{s.code ? ` (${s.code})` : ''}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Max Marks *</label>
                  <input type="number" value={newSubjectMax} onChange={e => setNewSubjectMax(e.target.value)} className={INPUT} />
                </div>
              </div>
              <div className="flex gap-2 mt-3">
                <button onClick={handleAddSubject} disabled={saving}
                  className="px-4 py-1.5 bg-blue-700 text-white text-xs font-semibold rounded-lg hover:bg-blue-800 disabled:opacity-60">
                  {saving ? 'Adding…' : 'Add'}
                </button>
                <button onClick={() => setShowSubjectForm(false)} className="text-xs text-gray-400 px-3">Cancel</button>
              </div>
            </div>
          )}

          {examSubjects.length === 0 ? (
            <div className="text-center py-10">
              <p className="text-3xl mb-2">📝</p>
              <p className="text-sm text-gray-400">No subjects added yet. Click "+ Add Subject".</p>
              <p className="text-xs text-gray-400 mt-1">Note: Add subjects first via Subjects page if list is empty.</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {examSubjects.map(es => (
                <div key={es.id} className="flex items-center justify-between px-5 py-4">
                  <div>
                    <p className="text-sm font-semibold text-gray-900">{es.subject_name}</p>
                    <p className="text-xs text-gray-400">Max: {es.max_marks} marks</p>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => openMarkEntry(es)}
                      className="text-xs text-green-700 border border-green-200 bg-green-50 hover:bg-green-100 px-3 py-1.5 rounded-lg font-medium transition">
                      Enter Marks
                    </button>
                    <button onClick={() => handleDeleteSubject(es.id)}
                      className="text-xs text-red-400 hover:text-red-600 border border-red-200 px-3 py-1.5 rounded-lg">
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        <p className="text-xs text-gray-400 text-center">{students.length} students in this batch will appear in marks entry.</p>
      </div>
    )
  }

  // ── LIST VIEW ─────────────────────────────────────────────
  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Exams</h1>
          <p className="text-sm text-gray-500 mt-0.5">Create exams, add subjects, enter marks</p>
        </div>
        <button onClick={() => { setEditExam(null); setExamForm(EMPTY_EXAM); setShowExamForm(true); setError('') }}
          className="px-4 py-2 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition">
          + New Exam
        </button>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl px-5 py-4">
        <label className="block text-sm font-medium text-gray-700 mb-1">Filter by Batch</label>
        <select value={filterBatch} onChange={e => setFilterBatch(e.target.value)} className={INPUT + ' max-w-xs'}>
          <option value="">All batches</option>
          {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </div>

      {error && <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">{error}</div>}
      {success && <div className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-4 py-3">✅ {success}</div>}

      {showExamForm && (
        <div className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">{editExam ? 'Edit Exam' : 'New Exam'}</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Exam Name *</label>
              <input type="text" value={examForm.name} onChange={e => setExamForm(p => ({ ...p, name: e.target.value }))} placeholder="e.g. Unit Test 1" className={INPUT} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Batch *</label>
              <select value={examForm.batch_id} onChange={e => setExamForm(p => ({ ...p, batch_id: e.target.value }))} className={INPUT}>
                <option value="">Select batch…</option>
                {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Exam Date *</label>
              <input type="date" value={examForm.date} onChange={e => setExamForm(p => ({ ...p, date: e.target.value }))} className={INPUT} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Total Max Marks <span className="text-gray-400 font-normal">(optional)</span></label>
              <input type="number" value={examForm.max_marks} onChange={e => setExamForm(p => ({ ...p, max_marks: e.target.value }))} placeholder="e.g. 300" className={INPUT} />
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <button onClick={handleSaveExam} disabled={saving}
              className="px-5 py-2 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 disabled:opacity-60 transition">
              {saving ? 'Saving…' : editExam ? 'Update Exam' : 'Create Exam'}
            </button>
            <button onClick={() => setShowExamForm(false)} className="px-5 py-2 text-sm text-gray-500 hover:text-gray-700">Cancel</button>
          </div>
        </div>
      )}

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        {exams.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-4xl mb-3">📋</p>
            <p className="text-sm text-gray-400 font-medium">No exams yet. Create one above.</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {exams.map(e => (
              <div key={e.id} onClick={() => openExam(e)}
                className="flex items-center justify-between px-5 py-4 cursor-pointer hover:bg-gray-50 transition">
                <div className="flex items-center gap-4">
                  <div className="text-center bg-blue-50 rounded-xl px-3 py-2 w-14 flex-shrink-0">
                    <p className="text-sm font-bold text-blue-700 leading-none">{new Date(e.date).toLocaleDateString('en-IN', { day: 'numeric' })}</p>
                    <p className="text-xs text-blue-500">{new Date(e.date).toLocaleDateString('en-IN', { month: 'short' })}</p>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-900">{e.name}</p>
                    <p className="text-xs text-gray-400">
                      {batchName(e.batch_id)}
                      {e.max_marks && <span className="ml-2">· {e.max_marks} marks</span>}
                    </p>
                  </div>
                </div>
                <span className="text-gray-300 text-sm">→</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

const INPUT = `w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white transition`
