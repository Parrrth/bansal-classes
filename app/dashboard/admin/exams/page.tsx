// app/dashboard/admin/exams/page.tsx
'use client'

import { useEffect, useState, useCallback, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type Batch          = { id: string; name: string }
type Subject        = { id: string; name: string; code: string | null }
type Exam           = { id: string; name: string; batch_id: string; date: string; max_marks: number | null }
type ExamSubjectRow = { id: string; exam_id: string; subject_id: string; max_marks: number; subject_name: string }
type Student        = { id: string; name: string; student_code: string | null }
type MarksStatus    = Record<string, number>   // examId -> count of students with marks
type View           = 'list' | 'detail' | 'marks'

const EMPTY_EXAM = { name: '', batch_id: '', date: '', max_marks: '' }

const INPUT = `w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
  focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white transition`

export default function ExamsPage() {
  const [batches,      setBatches]      = useState<Batch[]>([])
  const [subjects,     setSubjects]     = useState<Subject[]>([])
  const [exams,        setExams]        = useState<Exam[]>([])
  const [marksStatus,  setMarksStatus]  = useState<MarksStatus>({})
  const [filterBatch,  setFilterBatch]  = useState('')
  const [view,         setView]         = useState<View>('list')
  const [selExam,      setSelExam]      = useState<Exam | null>(null)
  const [examSubjects, setExamSubjects] = useState<ExamSubjectRow[]>([])
  const [students,     setStudents]     = useState<Student[]>([])
  const [selExamSub,   setSelExamSub]   = useState<ExamSubjectRow | null>(null)
  const [marksMap,     setMarksMap]     = useState<Record<string, string>>({})
  const [absentSet,    setAbsentSet]    = useState<Set<string>>(new Set())
  const [showExamForm, setShowExamForm] = useState(false)
  const [editExam,     setEditExam]     = useState<Exam | null>(null)
  const [examForm,     setExamForm]     = useState(EMPTY_EXAM)
  const [newSubjectId,  setNewSubjectId]  = useState('')
  const [newSubjectMax, setNewSubjectMax] = useState('100')
  const [showSubjectForm, setShowSubjectForm] = useState(false)
  const [saving,       setSaving]       = useState(false)
  const [savingMarks,  setSavingMarks]  = useState(false)
  const [detailLoading, setDetailLoading] = useState(false)
  const [msg,          setMsg]          = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const showMsg = useCallback((type: 'success' | 'error', text: string) => {
    setMsg({ type, text })
    setTimeout(() => setMsg(null), 5000)
  }, [])

  // ── Bootstrap ──────────────────────────────────────────────────────────────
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
    let q = supabase.from('exams').select('id,name,batch_id,date,max_marks').order('date', { ascending: false })
    if (filterBatch) q = q.eq('batch_id', filterBatch)
    const { data } = await q
    const list: Exam[] = data ?? []
    setExams(list)

    // For each exam count distinct students with marks saved — to show pending badge
    if (list.length > 0) {
      const { data: mData } = await supabase
        .from('marks')
        .select('exam_id, student_id')
        .in('exam_id', list.map(e => e.id))
      const counts: MarksStatus = {}
      for (const row of mData ?? []) {
        if (!counts[row.exam_id]) counts[row.exam_id] = 0
        counts[row.exam_id]++
      }
      setMarksStatus(counts)
    }
  }, [filterBatch])

  useEffect(() => { loadExams() }, [loadExams])

  // ── Open exam detail ───────────────────────────────────────────────────────
  async function openExam(exam: Exam) {
    setSelExam(exam)
    setMsg(null)
    setDetailLoading(true)
    setView('detail')
    const [{ data: es }, { data: stds }] = await Promise.all([
      supabase.from('exam_subjects').select('id,exam_id,subject_id,max_marks').eq('exam_id', exam.id),
      supabase.from('students').select('id,name,student_code').eq('batch_id', exam.batch_id).eq('is_active', true).order('name'),
    ])
    const rows: ExamSubjectRow[] = (es ?? []).map(row => ({
      ...row,
      subject_name: subjects.find(s => s.id === row.subject_id)?.name ?? '—',
    }))
    setExamSubjects(rows)
    setStudents(stds ?? [])
    setDetailLoading(false)
  }

  // ── Subject total validation ───────────────────────────────────────────────
  const subjectTotal = useMemo(() =>
    examSubjects.reduce((s, es) => s + (es.max_marks ?? 0), 0),
    [examSubjects]
  )

  const marksWarning = useMemo(() => {
    if (!selExam?.max_marks || examSubjects.length === 0) return null
    const diff = subjectTotal - selExam.max_marks
    if (diff === 0) return null
    return diff > 0
      ? `Subject marks total (${subjectTotal}) exceeds exam max (${selExam.max_marks}) by ${diff}. Update needed.`
      : `Subject marks total (${subjectTotal}) is ${Math.abs(diff)} short of exam max (${selExam.max_marks}).`
  }, [selExam, subjectTotal, examSubjects])

  // ── Open mark entry for a subject ─────────────────────────────────────────
  async function openMarkEntry(es: ExamSubjectRow) {
    setSelExamSub(es)
    setMsg(null)
    const { data } = await supabase
      .from('marks')
      .select('student_id,marks_obtained')
      .eq('exam_id', es.exam_id)
      .eq('subject_id', es.subject_id)
    const map: Record<string, string> = {}
    const absent = new Set<string>()
    // Students not in marks table at all are treated as "not entered yet" (not absent)
    // Absent = checkbox the admin ticked previously — we track by absence of row
    for (const r of data ?? []) {
      map[r.student_id] = String(r.marks_obtained ?? '')
    }
    // Students with NO row at all → show empty input (not absent)
    setMarksMap(map)
    setAbsentSet(absent)
    setView('marks')
  }

  // ── Save exam ──────────────────────────────────────────────────────────────
  async function saveExam() {
    if (!examForm.name || !examForm.batch_id || !examForm.date) {
      showMsg('error', 'Name, batch and date are required')
      return
    }
    setSaving(true)
    const payload = {
      name:      examForm.name.trim(),
      batch_id:  examForm.batch_id,
      date:      examForm.date,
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
    setSaving(false)
    if (!res.ok) { showMsg('error', json.error ?? 'Failed'); return }
    showMsg('success', editExam ? 'Exam updated!' : 'Exam created!')
    setShowExamForm(false); setEditExam(null); setExamForm(EMPTY_EXAM)
    await loadExams()
  }

  async function deleteExam(id: string) {
    if (!confirm('Delete this exam and all its marks? This cannot be undone.')) return
    const res = await fetch('/api/admin/manage-exams', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete', examId: id }),
    })
    if (!res.ok) { showMsg('error', 'Delete failed'); return }
    showMsg('success', 'Exam deleted.')
    await loadExams()
  }

  async function addSubject() {
    if (!newSubjectId || !selExam) return
    setSaving(true)
    const res = await fetch('/api/admin/manage-exam-subjects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'create',
        subject: { exam_id: selExam.id, subject_id: newSubjectId, max_marks: Number(newSubjectMax) || 100 },
      }),
    })
    const json = await res.json()
    setSaving(false)
    if (!res.ok) { showMsg('error', json.error ?? 'Failed to add subject'); return }
    setShowSubjectForm(false); setNewSubjectId(''); setNewSubjectMax('100')
    await openExam(selExam)
  }

  async function removeSubject(esId: string) {
    if (!confirm('Remove this subject and all its marks?')) return
    const res = await fetch('/api/admin/manage-exam-subjects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete', subjectId: esId }),
    })
    if (!res.ok) { showMsg('error', 'Failed to remove subject'); return }
    if (selExam) await openExam(selExam)
  }

  // ── Save marks ─────────────────────────────────────────────────────────────
  async function saveMarks() {
    if (!selExamSub) return
    // Validate: no mark exceeds subject max
    for (const s of students) {
      if (absentSet.has(s.id)) continue
      const val = marksMap[s.id]
      if (val === '' || val === undefined) continue
      const num = parseFloat(val)
      if (!isNaN(num) && num > selExamSub.max_marks) {
        showMsg('error', `${s.name}: marks (${num}) exceed max (${selExamSub.max_marks})`)
        return
      }
    }
    setSavingMarks(true)
    const marksArr = students.map(s => ({
      studentId:      s.id,
      marksObtained:  absentSet.has(s.id) ? null : (marksMap[s.id] !== '' && marksMap[s.id] !== undefined ? Number(marksMap[s.id]) : null),
      isAbsent:       absentSet.has(s.id),
    }))
    const res = await fetch('/api/admin/manage-marks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ examId: selExamSub.exam_id, subjectId: selExamSub.subject_id, marks: marksArr }),
    })
    const json = await res.json()
    setSavingMarks(false)
    if (!res.ok) { showMsg('error', json.error ?? 'Failed to save marks'); return }
    showMsg('success', `Saved ${json.saved} marks. ${json.absent > 0 ? `${json.absent} marked absent.` : ''}`)
    await loadExams()
  }

  // ──────────────────────────────────────────────────────────────────────────
  // MARKS VIEW
  // ──────────────────────────────────────────────────────────────────────────
  if (view === 'marks' && selExamSub) {
    const enteredCount = students.filter(s =>
      absentSet.has(s.id) || (marksMap[s.id] !== '' && marksMap[s.id] !== undefined)
    ).length
    const pendingCount = students.length - enteredCount

    return (
      <div className="max-w-3xl mx-auto space-y-5">
        <button
          onClick={() => setView('detail')}
          className="text-sm text-blue-600 hover:underline cursor-pointer flex items-center gap-1"
        >
          ← Back to exam
        </button>

        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Enter Marks</h1>
            <p className="text-sm text-gray-500 mt-0.5">
              {selExam?.name} · {selExamSub.subject_name}
              <span className="ml-2 text-xs bg-gray-100 px-2 py-0.5 rounded-full">Max: {selExamSub.max_marks}</span>
            </p>
          </div>
          <div className="flex items-center gap-3">
            {pendingCount > 0 && (
              <span className="text-xs bg-amber-50 text-amber-700 border border-amber-200 px-3 py-1.5 rounded-lg font-medium">
                ⏳ {pendingCount} pending
              </span>
            )}
            <button
              onClick={saveMarks}
              disabled={savingMarks}
              className="px-5 py-2 bg-teal-600 text-white text-sm font-semibold rounded-lg
                         hover:bg-teal-700 disabled:opacity-60 cursor-pointer transition"
            >
              {savingMarks ? (
                <span className="flex items-center gap-2">
                  <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Saving…
                </span>
              ) : 'Save All Marks'}
            </button>
          </div>
        </div>

        {msg && (
          <div className={`px-4 py-3 rounded-lg text-sm border ${
            msg.type === 'success' ? 'bg-green-50 text-green-700 border-green-100' : 'bg-red-50 text-red-700 border-red-100'
          }`}>{msg.text}</div>
        )}

        {students.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-xl py-14 text-center">
            <p className="text-sm text-gray-400">No active students in this batch</p>
          </div>
        ) : (
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Student</th>
                  <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Absent</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    Marks / {selExamSub.max_marks}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {students.map(s => {
                  const isAbsent = absentSet.has(s.id)
                  const val = marksMap[s.id] ?? ''
                  const num = parseFloat(val)
                  const overMax = !isNaN(num) && num > selExamSub.max_marks
                  return (
                    <tr key={s.id} className={`hover:bg-gray-50 transition ${ isAbsent ? 'opacity-50' : '' }`}>
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-900">{s.name}</p>
                        {s.student_code && <p className="text-xs text-gray-400">{s.student_code}</p>}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <input
                          type="checkbox"
                          checked={isAbsent}
                          onChange={e => {
                            const next = new Set(absentSet)
                            e.target.checked ? next.add(s.id) : next.delete(s.id)
                            setAbsentSet(next)
                            if (e.target.checked) {
                              setMarksMap(p => { const n = { ...p }; delete n[s.id]; return n })
                            }
                          }}
                          className="w-4 h-4 accent-teal-600 cursor-pointer"
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <input
                          type="number"
                          min={0}
                          max={selExamSub.max_marks}
                          step={0.5}
                          disabled={isAbsent}
                          value={isAbsent ? '' : val}
                          onChange={e => setMarksMap(p => ({ ...p, [s.id]: e.target.value }))}
                          className={`w-24 text-right border rounded-lg px-3 py-1.5 text-sm tabular-nums
                            focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent
                            disabled:opacity-30 disabled:cursor-not-allowed transition
                            ${ overMax ? 'border-red-400 bg-red-50 text-red-700' : 'border-gray-300' }`}
                          placeholder="—"
                        />
                        {overMax && (
                          <p className="text-xs text-red-500 mt-0.5">Exceeds max</p>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    )
  }

  // ──────────────────────────────────────────────────────────────────────────
  // DETAIL VIEW
  // ──────────────────────────────────────────────────────────────────────────
  if (view === 'detail' && selExam) {
    return (
      <div className="max-w-3xl mx-auto space-y-5">
        <button
          onClick={() => { setView('list'); setSelExam(null) }}
          className="text-sm text-blue-600 hover:underline cursor-pointer"
        >
          ← Back to exams
        </button>

        <div>
          <h1 className="text-xl font-bold text-gray-900">{selExam.name}</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {batches.find(b => b.id === selExam.batch_id)?.name ?? '—'}
            {' · '}
            {new Date(selExam.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
            {selExam.max_marks && (
              <span className="ml-2 text-xs bg-gray-100 px-2 py-0.5 rounded-full">Total: {selExam.max_marks}</span>
            )}
          </p>
        </div>

        {msg && (
          <div className={`px-4 py-3 rounded-lg text-sm border ${
            msg.type === 'success' ? 'bg-green-50 text-green-700 border-green-100' : 'bg-red-50 text-red-700 border-red-100'
          }`}>{msg.text}</div>
        )}

        {/* Subject total vs exam max warning */}
        {marksWarning && (
          <div className="px-4 py-3 rounded-lg text-sm border bg-amber-50 text-amber-800 border-amber-200 flex items-start gap-2">
            <span className="mt-0.5">⚠️</span>
            <span>{marksWarning}</span>
          </div>
        )}

        {/* Subjects */}
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-gray-700">Subjects</p>
              {examSubjects.length > 0 && selExam.max_marks && (
                <p className="text-xs text-gray-400 mt-0.5">
                  Subject total: {subjectTotal} / {selExam.max_marks}
                </p>
              )}
            </div>
            <button
              onClick={() => setShowSubjectForm(v => !v)}
              className="text-sm text-blue-600 hover:underline cursor-pointer font-medium"
            >
              {showSubjectForm ? 'Cancel' : '+ Add Subject'}
            </button>
          </div>

          {showSubjectForm && (
            <div className="px-5 py-4 border-b border-gray-100 bg-blue-50/40">
              <div className="flex gap-3 items-end flex-wrap">
                <div className="flex-1 min-w-[160px]">
                  <label className="text-xs text-gray-500 block mb-1">Subject</label>
                  <select
                    value={newSubjectId}
                    onChange={e => setNewSubjectId(e.target.value)}
                    className={INPUT}
                  >
                    <option value="">Select subject…</option>
                    {subjects
                      .filter(s => !examSubjects.some(es => es.subject_id === s.id))
                      .map(s => <option key={s.id} value={s.id}>{s.name}{s.code ? ` (${s.code})` : ''}</option>)
                    }
                  </select>
                </div>
                <div className="w-28">
                  <label className="text-xs text-gray-500 block mb-1">Max Marks</label>
                  <input
                    type="number"
                    value={newSubjectMax}
                    onChange={e => setNewSubjectMax(e.target.value)}
                    className={INPUT}
                    min={1}
                  />
                </div>
                <button
                  onClick={addSubject}
                  disabled={saving || !newSubjectId}
                  className="px-4 py-2 bg-blue-700 text-white text-sm font-semibold rounded-lg
                             hover:bg-blue-800 disabled:opacity-50 cursor-pointer transition"
                >
                  {saving ? '…' : 'Add'}
                </button>
              </div>
            </div>
          )}

          {detailLoading ? (
            <div className="px-5 py-8 text-center">
              <div className="w-6 h-6 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
            </div>
          ) : examSubjects.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <p className="text-sm text-gray-400">No subjects added yet. Add a subject to start entering marks.</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {examSubjects.map(es => (
                <div key={es.id} className="flex items-center justify-between px-5 py-3 hover:bg-gray-50 transition">
                  <div>
                    <p className="text-sm font-medium text-gray-900">{es.subject_name}</p>
                    <p className="text-xs text-gray-400">Max: {es.max_marks}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => openMarkEntry(es)}
                      className="text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100
                                 border border-teal-200 px-3 py-1.5 rounded-lg cursor-pointer transition"
                    >
                      Enter Marks
                    </button>
                    <button
                      onClick={() => removeSubject(es.id)}
                      className="text-xs text-red-500 hover:text-red-700 cursor-pointer transition"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Students */}
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 bg-gray-50">
            <p className="text-sm font-semibold text-gray-700">Students ({students.length})</p>
          </div>
          {students.length === 0 ? (
            <p className="px-5 py-4 text-sm text-gray-400">No active students in this batch.</p>
          ) : (
            <div className="px-5 py-3 flex flex-wrap gap-2">
              {students.map(s => (
                <span key={s.id} className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded-full">
                  {s.name}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    )
  }

  // ──────────────────────────────────────────────────────────────────────────
  // LIST VIEW
  // ──────────────────────────────────────────────────────────────────────────
  return (
    <div className="max-w-4xl mx-auto space-y-5">

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Exams</h1>
          <p className="text-sm text-gray-500 mt-0.5">{exams.length} exam{exams.length !== 1 ? 's' : ''}</p>
        </div>
        <button
          onClick={() => { setShowExamForm(true); setEditExam(null); setExamForm(EMPTY_EXAM) }}
          disabled={saving}
          className="px-4 py-2 bg-blue-700 text-white text-sm font-semibold rounded-lg
                     hover:bg-blue-800 disabled:opacity-50 cursor-pointer transition"
        >
          + New Exam
        </button>
      </div>

      {msg && (
        <div className={`px-4 py-3 rounded-lg text-sm border ${
          msg.type === 'success' ? 'bg-green-50 text-green-700 border-green-100' : 'bg-red-50 text-red-700 border-red-100'
        }`}>{msg.text}</div>
      )}

      {/* Create / Edit form */}
      {showExamForm && (
        <div className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
            {editExam ? 'Edit Exam' : 'New Exam'}
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Exam Name *</label>
              <input
                value={examForm.name}
                onChange={e => setExamForm(f => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Unit Test 1"
                className={INPUT}
                disabled={saving}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Batch *</label>
              <select
                value={examForm.batch_id}
                onChange={e => setExamForm(f => ({ ...f, batch_id: e.target.value }))}
                className={INPUT}
                disabled={saving}
              >
                <option value="">Select batch…</option>
                {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Date *</label>
              <input
                type="date"
                value={examForm.date}
                onChange={e => setExamForm(f => ({ ...f, date: e.target.value }))}
                className={INPUT}
                disabled={saving}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Overall Max Marks <span className="text-gray-400 font-normal">(optional)</span></label>
              <input
                type="number"
                value={examForm.max_marks}
                onChange={e => setExamForm(f => ({ ...f, max_marks: e.target.value }))}
                placeholder="e.g. 300"
                className={INPUT}
                disabled={saving}
                min={1}
              />
            </div>
          </div>
          <div className="flex gap-3 pt-1">
            <button
              onClick={saveExam}
              disabled={saving}
              className="px-5 py-2 bg-blue-700 text-white text-sm font-semibold rounded-lg
                         hover:bg-blue-800 disabled:opacity-60 cursor-pointer transition"
            >
              {saving ? (
                <span className="flex items-center gap-2">
                  <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Saving…
                </span>
              ) : editExam ? 'Update Exam' : 'Create Exam'}
            </button>
            <button
              onClick={() => { setShowExamForm(false); setEditExam(null) }}
              disabled={saving}
              className="px-5 py-2 text-sm text-gray-500 hover:text-gray-700 disabled:opacity-50 cursor-pointer transition"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Filter */}
      <div className="bg-white border border-gray-200 rounded-xl p-4">
        <select
          value={filterBatch}
          onChange={e => setFilterBatch(e.target.value)}
          className={INPUT}
        >
          <option value="">All batches</option>
          {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </div>

      {/* Exams list */}
      {exams.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl py-14 text-center">
          <p className="text-3xl mb-2">📝</p>
          <p className="text-sm text-gray-400">No exams found. Create one above.</p>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 bg-gray-50">
            <p className="text-sm font-semibold text-gray-700">All Exams ({exams.length})</p>
          </div>
          <div className="divide-y divide-gray-50">
            {exams.map(exam => {
              const hasMissingMarks = !marksStatus[exam.id]
              const batchName = batches.find(b => b.id === exam.batch_id)?.name ?? '—'
              return (
                <div key={exam.id} className="px-5 py-4 flex items-center justify-between gap-4 hover:bg-gray-50 transition">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold text-gray-900 truncate">{exam.name}</p>
                      {hasMissingMarks && (
                        <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-amber-50 text-amber-700 border border-amber-200 flex-shrink-0">
                          ⏳ Marks Pending
                        </span>
                      )}
                      {!hasMissingMarks && (
                        <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-green-50 text-green-700 border border-green-100 flex-shrink-0">
                          ✓ Marks Entered
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 mt-1 text-xs text-gray-400 flex-wrap">
                      <span>📚 {batchName}</span>
                      <span>📅 {new Date(exam.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                      {exam.max_marks && <span>🎯 Max: {exam.max_marks}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      onClick={() => openExam(exam)}
                      className="text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100
                                 border border-blue-200 px-3 py-1.5 rounded-lg cursor-pointer transition"
                    >
                      Open
                    </button>
                    <button
                      onClick={() => {
                        setEditExam(exam)
                        setExamForm({ name: exam.name, batch_id: exam.batch_id, date: exam.date, max_marks: exam.max_marks?.toString() ?? '' })
                        setShowExamForm(true)
                        window.scrollTo({ top: 0, behavior: 'smooth' })
                      }}
                      className="text-xs font-medium text-gray-600 hover:text-gray-900 cursor-pointer transition"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => deleteExam(exam.id)}
                      className="text-xs text-red-500 hover:text-red-700 cursor-pointer transition"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
