// src/app/dashboard/admin/exams/[examId]/edit/page.tsx
// @ts-nocheck

'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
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
};

type SubjectRow = {
  subject_id: string;
  max_marks: string;
};

export default function EditExamPage() {
  const params = useParams();
  const router = useRouter();
  const examId = params?.examId as string;

  const [batches, setBatches] = useState<Batch[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [examName, setExamName] = useState('');
  const [examDate, setExamDate] = useState('');
  const [batchId, setBatchId] = useState('');
  const [subjectRows, setSubjectRows] = useState<SubjectRow[]>([
    { subject_id: '', max_marks: '100' },
  ]);
  const [originalSubjectIds, setOriginalSubjectIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const loadPage = async () => {
    if (!examId) return;

    try {
      setLoading(true);
      setMessage('');

      const batchResult = await supabase
        .from('batches')
        .select('id, name, academic_year')
        .order('name', { ascending: true });

      const subjectResult = await supabase
        .from('subjects')
        .select('id, name')
        .order('name', { ascending: true });

      const examResult = await supabase
        .from('exams')
        .select('id, name, date, batch_id')
        .eq('id', examId)
        .single();

      const examSubjectsResult = await supabase
        .from('exam_subjects')
        .select('subject_id, max_marks')
        .eq('exam_id', examId);

      if (batchResult.error) {
        setMessage(`Failed to load batches: ${batchResult.error.message}`);
        return;
      }

      if (subjectResult.error) {
        setMessage(`Failed to load subjects: ${subjectResult.error.message}`);
        return;
      }

      if (examResult.error) {
        setMessage(`Failed to load exam: ${examResult.error.message}`);
        return;
      }

      if (examSubjectsResult.error) {
        setMessage(`Failed to load exam subjects: ${examSubjectsResult.error.message}`);
        return;
      }

      setBatches((batchResult.data || []) as Batch[]);
      setSubjects((subjectResult.data || []) as Subject[]);

      const exam = examResult.data as any;
      setExamName(exam.name || '');
      setExamDate(exam.date || '');
      setBatchId(exam.batch_id || '');

      const rows = ((examSubjectsResult.data || []) as any[]).map((row) => ({
        subject_id: row.subject_id,
        max_marks: String(row.max_marks ?? 0),
      }));

      setSubjectRows(rows.length > 0 ? rows : [{ subject_id: '', max_marks: '100' }]);
      setOriginalSubjectIds(rows.map((r) => r.subject_id));
    } catch (err) {
      console.log(err);
      setMessage('Unexpected error while loading edit exam page.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPage();
  }, [examId]);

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

  const handleSave = async () => {
    if (!examName.trim()) {
      setMessage('Please enter exam name.');
      return;
    }

    if (!batchId) {
      setMessage('Please select a batch.');
      return;
    }

    const cleanRows = subjectRows.filter(
      (row) => row.subject_id && row.max_marks !== ''
    );

    if (cleanRows.length === 0) {
      setMessage('Please keep at least one subject.');
      return;
    }

    const uniqueSubjectIds = new Set(cleanRows.map((r) => r.subject_id));
    if (uniqueSubjectIds.size !== cleanRows.length) {
      setMessage('Same subject cannot be added twice.');
      return;
    }

    try {
      setSaving(true);
      setMessage('');

      const totalMaxMarks = cleanRows.reduce(
        (sum, row) => sum + (parseFloat(row.max_marks || '0') || 0),
        0
      );

      const newSubjectIds = cleanRows.map((r) => r.subject_id);
      const removedSubjectIds = originalSubjectIds.filter(
        (oldId) => !newSubjectIds.includes(oldId)
      );

      const examUpdate = await supabase
        .from('exams')
        .update({
          name: examName.trim(),
          date: examDate || null,
          batch_id: batchId,
          max_marks: totalMaxMarks,
        })
        .eq('id', examId);

      if (examUpdate.error) {
        setMessage(`Failed to update exam: ${examUpdate.error.message}`);
        return;
      }

      if (removedSubjectIds.length > 0) {
        const deleteRemovedMarks = await supabase
          .from('marks')
          .delete()
          .eq('exam_id', examId)
          .in('subject_id', removedSubjectIds);

        if (deleteRemovedMarks.error) {
          setMessage(`Failed to clean removed subject marks: ${deleteRemovedMarks.error.message}`);
          return;
        }
      }

      const deleteExistingSubjects = await supabase
        .from('exam_subjects')
        .delete()
        .eq('exam_id', examId);

      if (deleteExistingSubjects.error) {
        setMessage(`Failed to refresh exam subjects: ${deleteExistingSubjects.error.message}`);
        return;
      }

      const insertSubjects = await supabase
        .from('exam_subjects')
        .insert(
          cleanRows.map((row) => ({
            exam_id: examId,
            subject_id: row.subject_id,
            max_marks: parseFloat(row.max_marks || '0') || 0,
          }))
        );

      if (insertSubjects.error) {
        setMessage(`Failed to save exam subjects: ${insertSubjects.error.message}`);
        return;
      }

      setMessage('Exam updated successfully.');

      setTimeout(() => {
        router.push('/dashboard/admin/exams');
      }, 800);
    } catch (err) {
      console.log(err);
      setMessage('Unexpected error while updating exam.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center gap-4">
        <h1 className="text-xl font-semibold">Edit Exam</h1>
        <Link href="/dashboard/admin/exams" className="text-blue-600 hover:underline text-sm">
          Back to Exams
        </Link>
      </div>

      {message && (
        <div className="rounded bg-blue-50 border border-blue-200 px-3 py-2 text-sm text-blue-800">
          {message}
        </div>
      )}

      {loading ? (
        <div className="text-sm text-gray-500">Loading exam...</div>
      ) : (
        <div className="border rounded p-4 space-y-4">
          <div className="flex flex-wrap gap-4 items-end">
            <div className="flex flex-col">
              <label className="text-sm font-medium mb-1">Test name</label>
              <input
                type="text"
                className="border rounded px-2 py-1 text-sm min-w-[180px]"
                value={examName}
                onChange={(e) => setExamName(e.target.value)}
              />
            </div>

            <div className="flex flex-col">
              <label className="text-sm font-medium mb-1">Date</label>
              <input
                type="date"
                className="border rounded px-2 py-1 text-sm"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
              />
            </div>

            <div className="flex flex-col">
              <label className="text-sm font-medium mb-1">Batch</label>
              <select
                className="border rounded px-2 py-1 text-sm min-w-[220px]"
                value={batchId}
                onChange={(e) => setBatchId(e.target.value)}
              >
                <option value="">Select batch</option>
                {batches.map((batch) => (
                  <option key={batch.id} value={batch.id}>
                    {batch.name}{batch.academic_year ? ` (${batch.academic_year})` : ''}
                  </option>
                ))}
              </select>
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
            onClick={handleSave}
            disabled={saving}
            className="bg-blue-600 text-white text-sm px-4 py-2 rounded disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </div>
      )}
    </div>
  );
}
