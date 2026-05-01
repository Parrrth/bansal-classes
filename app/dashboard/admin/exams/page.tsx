// src/app/dashboard/admin/exams/page.tsx
// @ts-nocheck

'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL as string,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string
);

type Batch = {
  id: string;
  name: string;
  academic_year: string | null;
};

type Subject = {
  id: string;
  name: string;
  code?: string | null;
};

type Exam = {
  id: string;
  name: string | null;
  date: string | null;
  batch_id: string | null;
  max_marks: number | null;
};

type ExamSubjectRow = {
  subject_id: string;
  max_marks: string;
};

export default function ExamsPage() {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [exams, setExams] = useState<any[]>([]);

  const [newExamName, setNewExamName] = useState('');
  const [newExamDate, setNewExamDate] = useState(() => {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  });
  const [newBatchId, setNewBatchId] = useState('');
  const [subjectRows, setSubjectRows] = useState<ExamSubjectRow[]>([
    { subject_id: '', max_marks: '100' },
  ]);

  const [loadingMeta, setLoadingMeta] = useState(false);
  const [loadingExams, setLoadingExams] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingExamId, setDeletingExamId] = useState('');
  const [message, setMessage] = useState('');

  const batchMap = useMemo(() => {
    const map: Record<string, Batch> = {};
    batches.forEach((b) => {
      map[b.id] = b;
    });
    return map;
  }, [batches]);

  const subjectMap = useMemo(() => {
    const map: Record<string, Subject> = {};
    subjects.forEach((s) => {
      map[s.id] = s;
    });
    return map;
  }, [subjects]);

  const loadMeta = async () => {
    try {
      setLoadingMeta(true);

      const batchResult = await supabase
        .from('batches')
        .select('id, name, academic_year')
        .order('name', { ascending: true });

      const subjectResult = await supabase
        .from('subjects')
        .select('id, name, code')
        .order('name', { ascending: true });

      if (batchResult.error) {
        setMessage(`Failed to load batches: ${batchResult.error.message}`);
      } else {
        const batchData = (batchResult.data || []) as Batch[];
        setBatches(batchData);
        if (batchData.length > 0) {
          setNewBatchId((prev) => prev || batchData[0].id);
        }
      }

      if (subjectResult.error) {
        setMessage((prev) =>
          prev
            ? `${prev} | Failed to load subjects: ${subjectResult.error.message}`
            : `Failed to load subjects: ${subjectResult.error.message}`
        );
      } else {
        setSubjects((subjectResult.data || []) as Subject[]);
      }
    } catch (err) {
      console.log(err);
      setMessage('Unexpected error while loading batches/subjects.');
    } finally {
      setLoadingMeta(false);
    }
  };

  const loadExams = async () => {
    try {
      setLoadingExams(true);

      const examResult = await supabase
        .from('exams')
        .select('id, name, date, batch_id, max_marks')
        .order('date', { ascending: false });

      if (examResult.error) {
        setMessage((prev) =>
          prev
            ? `${prev} | Failed to load exams: ${examResult.error.message}`
            : `Failed to load exams: ${examResult.error.message}`
        );
        setExams([]);
        return;
      }

      const examRows = (examResult.data || []) as Exam[];

      if (examRows.length === 0) {
        setExams([]);
        return;
      }

      const examIds = examRows.map((e) => e.id);

      const examSubjectsResult = await supabase
        .from('exam_subjects')
        .select('exam_id, subject_id, max_marks')
        .in('exam_id', examIds);

      if (examSubjectsResult.error) {
        setMessage((prev) =>
          prev
            ? `${prev} | Failed to load exam subjects: ${examSubjectsResult.error.message}`
            : `Failed to load exam subjects: ${examSubjectsResult.error.message}`
        );
        setExams(
          examRows.map((e) => ({
            ...e,
            exam_subjects: [],
            total_max_marks: Number(e.max_marks || 0),
          }))
        );
        return;
      }

      const grouped: Record<string, any[]> = {};
      ((examSubjectsResult.data || []) as any[]).forEach((row) => {
        if (!grouped[row.exam_id]) grouped[row.exam_id] = [];
        grouped[row.exam_id].push(row);
      });

      const finalExams = examRows.map((exam) => {
        const subs = grouped[exam.id] || [];
        const totalMax = subs.length
          ? subs.reduce((sum, s) => sum + Number(s.max_marks || 0), 0)
          : Number(exam.max_marks || 0);

        return {
          ...exam,
          exam_subjects: subs,
          total_max_marks: totalMax,
        };
      });

      setExams(finalExams);
    } catch (err) {
      console.log(err);
      setMessage((prev) =>
        prev
          ? `${prev} | Unexpected error while loading exams.`
          : 'Unexpected error while loading exams.'
      );
      setExams([]);
    } finally {
      setLoadingExams(false);
    }
  };

  useEffect(() => {
    loadMeta();
    loadExams();
  }, []);

  const addSubjectRow = () => {
    setSubjectRows((prev) => [...prev, { subject_id: '', max_marks: '100' }]);
  };

  const removeSubjectRow = (index: number) => {
    setSubjectRows((prev) => prev.filter((_, i) => i !== index));
  };

  const updateSubjectRow = (
    index: number,
    key: 'subject_id' | 'max_marks',
    value: string
  ) => {
    setSubjectRows((prev) =>
      prev.map((row, i) => (i === index ? { ...row, [key]: value } : row))
    );
  };

  const handleCreateExam = async () => {
    if (!newExamName.trim()) {
      setMessage('Please enter exam name.');
      return;
    }

    if (!newBatchId) {
      setMessage('Please select a batch.');
      return;
    }

    const cleanRows = subjectRows.filter(
      (row) => row.subject_id && row.max_marks !== ''
    );

    if (cleanRows.length === 0) {
      setMessage('Please add at least one subject with max marks.');
      return;
    }

    const uniqueSubjectIds = new Set(cleanRows.map((r) => r.subject_id));
    if (uniqueSubjectIds.size !== cleanRows.length) {
      setMessage('Please do not select the same subject twice.');
      return;
    }

    try {
      setSaving(true);
      setMessage('');

      const totalMaxMarks = cleanRows.reduce(
        (sum, row) => sum + (parseFloat(row.max_marks || '0') || 0),
        0
      );

      const examInsert = await supabase
        .from('exams')
        .insert([
          {
            name: newExamName.trim(),
            date: newExamDate || null,
            batch_id: newBatchId,
            max_marks: totalMaxMarks,
          },
        ])
        .select('id')
        .single();

      if (examInsert.error) {
        setMessage(`Failed to create exam: ${examInsert.error.message}`);
        return;
      }

      const examId = examInsert.data.id;

      const examSubjectRows = cleanRows.map((row) => ({
        exam_id: examId,
        subject_id: row.subject_id,
        max_marks: parseFloat(row.max_marks || '0') || 0,
      }));

      const examSubjectsInsert = await supabase
        .from('exam_subjects')
        .insert(examSubjectRows);

      if (examSubjectsInsert.error) {
        setMessage(`Exam created, but failed to add subjects: ${examSubjectsInsert.error.message}`);
        return;
      }

      setNewExamName('');
      setSubjectRows([{ subject_id: '', max_marks: '100' }]);

      await loadExams();
      setMessage('Exam created successfully.');
    } catch (err) {
      console.log(err);
      setMessage('Unexpected error while creating exam.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteExam = async (examId: string, examName: string | null) => {
    const confirmed = window.confirm(
      `Delete exam "${examName || 'Untitled Exam'}"? This will also delete linked subject rows and marks.`
    );

    if (!confirmed) return;

    try {
      setDeletingExamId(examId);
      setMessage('');

      const deleteResult = await supabase
        .from('exams')
        .delete()
        .eq('id', examId);

      if (deleteResult.error) {
        setMessage(`Failed to delete exam: ${deleteResult.error.message}`);
        return;
      }

      await loadExams();
      setMessage('Exam deleted successfully.');
    } catch (err) {
      console.log(err);
      setMessage('Unexpected error while deleting exam.');
    } finally {
      setDeletingExamId('');
    }
  };

  const batchLabelById = (id: string | null) => {
    if (!id) return '-';
    const batch = batchMap[id];
    if (!batch) return '-';
    return `${batch.name}${batch.academic_year ? ` (${batch.academic_year})` : ''}`;
  };

  return (
    <div className="p-4 space-y-4">
      <h1 className="text-xl font-semibold">Exams</h1>

      {message && (
        <div className="rounded bg-blue-50 border border-blue-200 px-3 py-2 text-sm text-blue-800">
          {message}
        </div>
      )}

      <div className="border rounded p-4 space-y-4">
        <h2 className="text-lg font-medium">Create exam</h2>

        <div className="flex flex-wrap gap-4 items-end">
          <div className="flex flex-col">
            <label className="text-sm font-medium mb-1">Test name</label>
            <input
              type="text"
              placeholder="e.g. Test 1"
              className="border rounded px-2 py-1 text-sm min-w-[180px]"
              value={newExamName}
              onChange={(e) => setNewExamName(e.target.value)}
            />
          </div>

          <div className="flex flex-col">
            <label className="text-sm font-medium mb-1">Date</label>
            <input
              type="date"
              className="border rounded px-2 py-1 text-sm"
              value={newExamDate}
              onChange={(e) => setNewExamDate(e.target.value)}
            />
          </div>

          <div className="flex flex-col">
            <label className="text-sm font-medium mb-1">Batch</label>
            {loadingMeta ? (
              <div className="text-sm text-gray-500">Loading batches...</div>
            ) : (
              <select
                className="border rounded px-2 py-1 text-sm min-w-[220px]"
                value={newBatchId}
                onChange={(e) => setNewBatchId(e.target.value)}
              >
                <option value="">Select batch</option>
                {batches.map((batch) => (
                  <option key={batch.id} value={batch.id}>
                    {batch.name}{batch.academic_year ? ` (${batch.academic_year})` : ''}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="space-y-3">
          <div className="text-sm font-medium">Subjects in this test</div>

          {subjectRows.map((row, index) => (
            <div key={index} className="flex flex-wrap gap-3 items-end">
              <div className="flex flex-col">
                <label className="text-sm mb-1">Subject</label>
                <select
                  className="border rounded px-2 py-1 text-sm min-w-[180px]"
                  value={row.subject_id}
                  onChange={(e) => updateSubjectRow(index, 'subject_id', e.target.value)}
                >
                  <option value="">Select subject</option>
                  {subjects.map((subject) => (
                    <option key={subject.id} value={subject.id}>
                      {subject.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col">
                <label className="text-sm mb-1">Max marks</label>
                <input
                  type="number"
                  min="0"
                  className="border rounded px-2 py-1 text-sm w-28"
                  value={row.max_marks}
                  onChange={(e) => updateSubjectRow(index, 'max_marks', e.target.value)}
                />
              </div>

              <button
                type="button"
                onClick={() => removeSubjectRow(index)}
                disabled={subjectRows.length === 1}
                className="border rounded px-3 py-2 text-sm disabled:opacity-50"
              >
                Remove
              </button>
            </div>
          ))}

          <button
            type="button"
            onClick={addSubjectRow}
            className="border rounded px-3 py-2 text-sm"
          >
            + Add subject
          </button>
        </div>

        <button
          type="button"
          onClick={handleCreateExam}
          disabled={saving || loadingMeta}
          className="bg-blue-600 text-white text-sm px-4 py-2 rounded disabled:opacity-60"
        >
          {saving ? 'Creating...' : 'Create exam'}
        </button>
      </div>

      <div className="border rounded p-4">
        <h2 className="text-lg font-medium mb-4">All exams</h2>

        {loadingExams ? (
          <div className="text-sm text-gray-500">Loading exams...</div>
        ) : exams.length === 0 ? (
          <div className="text-sm text-gray-500">No exams found.</div>
        ) : (
          <table className="min-w-full border text-sm">
            <thead className="bg-gray-100">
              <tr>
                <th className="border px-2 py-1 text-left">#</th>
                <th className="border px-2 py-1 text-left">Test</th>
                <th className="border px-2 py-1 text-left">Date</th>
                <th className="border px-2 py-1 text-left">Batch</th>
                <th className="border px-2 py-1 text-left">Subjects</th>
                <th className="border px-2 py-1 text-left">Total Max</th>
                <th className="border px-2 py-1 text-left">Actions</th>
              </tr>
            </thead>
            <tbody>
              {exams.map((exam, index) => (
                <tr key={exam.id}>
                  <td className="border px-2 py-1">{index + 1}</td>
                  <td className="border px-2 py-1">{exam.name || '-'}</td>
                  <td className="border px-2 py-1">{exam.date || '-'}</td>
                  <td className="border px-2 py-1">{batchLabelById(exam.batch_id)}</td>
                  <td className="border px-2 py-1">
                    {(exam.exam_subjects || []).length === 0
                      ? '-'
                      : (exam.exam_subjects || [])
                          .map((s: any) => {
                            const subject = subjectMap[s.subject_id];
                            return `${subject?.name || 'Subject'} (${s.max_marks})`;
                          })
                          .join(', ')}
                  </td>
                  <td className="border px-2 py-1">{exam.total_max_marks}</td>
                  <td className="border px-2 py-1">
                    <div className="flex gap-3 flex-wrap">
                      <Link
                        href={`/dashboard/admin/exams/${exam.id}/marks`}
                        className="text-blue-600 hover:underline"
                      >
                        Marks
                      </Link>
                      <Link
                        href={`/dashboard/admin/exams/${exam.id}/upload`}
                        className="text-blue-600 hover:underline"
                      >
                        Upload CSV
                      </Link>
                      <Link
                        href={`/dashboard/admin/exams/${exam.id}/edit`}
                        className="text-blue-600 hover:underline"
                      >
                        Edit
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDeleteExam(exam.id, exam.name)}
                        disabled={deletingExamId === exam.id}
                        className="text-red-600 hover:underline disabled:opacity-60"
                      >
                        {deletingExamId === exam.id ? 'Deleting...' : 'Delete'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
