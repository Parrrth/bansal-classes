// src/app/dashboard/admin/exams/[examId]/marks/page.tsx
// @ts-nocheck

'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL as string,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string
);

export default function ExamMarksPage() {
  const params = useParams();
  const examId = params?.examId as string;

  const [exam, setExam] = useState<any>(null);
  const [examSubjects, setExamSubjects] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [marksMap, setMarksMap] = useState<Record<string, Record<string, string>>>({});
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const totalMaxMarks = useMemo(() => {
    return examSubjects.reduce((sum, s) => sum + Number(s.max_marks || 0), 0);
  }, [examSubjects]);

  const loadPage = async () => {
    if (!examId) return;

    try {
      setLoading(true);
      setMessage('');

      const examResult = await supabase
        .from('exams')
        .select('id, name, date, batch_id')
        .eq('id', examId)
        .single();

      if (examResult.error) {
        setMessage(`Failed to load exam: ${examResult.error.message}`);
        return;
      }

      const examData = examResult.data;
      setExam(examData);

      const examSubjectsResult = await supabase
        .from('exam_subjects')
        .select('id, exam_id, subject_id, max_marks, subjects(id, name)')
        .eq('exam_id', examId);

      if (examSubjectsResult.error) {
        setMessage(`Failed to load exam subjects: ${examSubjectsResult.error.message}`);
        return;
      }

      const examSubs = (examSubjectsResult.data || []) as any[];
      setExamSubjects(examSubs);

      const studentResult = await supabase
        .from('students')
        .select('id, name, school_name, batch_id')
        .eq('batch_id', examData.batch_id);

      if (studentResult.error) {
        setMessage(`Failed to load students: ${studentResult.error.message}`);
        return;
      }

      const studentsData = ((studentResult.data || []) as any[])
        .sort((a, b) =>
          String(a.name || a.school_name || '').localeCompare(
            String(b.name || b.school_name || '')
          )
        );

      setStudents(studentsData);

      const studentIds = studentsData.map((s) => s.id);

      if (studentIds.length === 0 || examSubs.length === 0) {
        setMarksMap({});
        return;
      }

      const marksResult = await supabase
        .from('marks')
        .select('student_id, subject_id, marks_obtained')
        .eq('exam_id', examId)
        .in('student_id', studentIds);

      if (marksResult.error) {
        setMessage(`Failed to load marks: ${marksResult.error.message}`);
        return;
      }

      const nextMap: Record<string, Record<string, string>> = {};

      studentsData.forEach((student) => {
        nextMap[student.id] = {};
        examSubs.forEach((sub) => {
          nextMap[student.id][sub.subject_id] = '';
        });
      });

      ((marksResult.data || []) as any[]).forEach((row) => {
        if (!nextMap[row.student_id]) nextMap[row.student_id] = {};
        nextMap[row.student_id][row.subject_id] =
          row.marks_obtained != null ? String(row.marks_obtained) : '';
      });

      setMarksMap(nextMap);
    } catch (err) {
      console.log(err);
      setMessage('Unexpected error while loading marks page.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPage();
  }, [examId]);

  const handleMarkChange = (studentId: string, subjectId: string, value: string) => {
    setMarksMap((prev) => ({
      ...prev,
      [studentId]: {
        ...(prev[studentId] || {}),
        [subjectId]: value,
      },
    }));
  };

  const getStudentTotal = (studentId: string) => {
    const row = marksMap[studentId] || {};
    return examSubjects.reduce((sum, sub) => {
      const val = parseFloat(row[sub.subject_id] || '0');
      return sum + (Number.isNaN(val) ? 0 : val);
    }, 0);
  };

  const handleSave = async () => {
    if (!examId || students.length === 0 || examSubjects.length === 0) {
      setMessage('No students or subjects available.');
      return;
    }

    try {
      setSaving(true);
      setMessage('');

      const rowsToUpsert: any[] = [];

      for (const student of students) {
        for (const sub of examSubjects) {
          const raw = String(marksMap?.[student.id]?.[sub.subject_id] || '').trim();
          if (raw === '') continue;

          const num = parseFloat(raw);
          if (Number.isNaN(num)) continue;

          if (num < 0) {
            setMessage('Marks cannot be negative.');
            setSaving(false);
            return;
          }

          if (num > Number(sub.max_marks || 0)) {
            setMessage(
              `Marks cannot exceed subject max marks (${sub.max_marks}) for ${sub.subjects?.name || 'subject'}.`
            );
            setSaving(false);
            return;
          }

          rowsToUpsert.push({
            exam_id: examId,
            student_id: student.id,
            subject_id: sub.subject_id,
            marks_obtained: num,
          });
        }
      }

      const saveResult = await supabase
        .from('marks')
        .upsert(rowsToUpsert, {
          onConflict: 'exam_id,student_id,subject_id',
        });

      if (saveResult.error) {
        setMessage(`Failed to save marks: ${saveResult.error.message}`);
        return;
      }

      setMessage('Marks saved successfully.');
      await loadPage();
    } catch (err) {
      console.log(err);
      setMessage('Unexpected error while saving marks.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-xl font-semibold">Marks Entry</h1>
        <div className="flex gap-3 text-sm">
          <Link href="/dashboard/admin/exams" className="text-blue-600 hover:underline">
            Back to Exams
          </Link>
          <Link
            href={`/dashboard/admin/exams/${examId}/upload`}
            className="text-blue-600 hover:underline"
          >
            Upload CSV
          </Link>
        </div>
      </div>

      {message && (
        <div className="rounded bg-blue-50 border border-blue-200 px-3 py-2 text-sm text-blue-800">
          {message}
        </div>
      )}

      {loading ? (
        <div className="text-sm text-gray-500">Loading exam...</div>
      ) : !exam ? (
        <div className="text-sm text-gray-500">Exam not found.</div>
      ) : (
        <>
          <div className="border rounded p-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm">
              <div>
                <div className="font-medium">Test</div>
                <div>{exam.name || '-'}</div>
              </div>
              <div>
                <div className="font-medium">Date</div>
                <div>{exam.date || '-'}</div>
              </div>
              <div>
                <div className="font-medium">Subjects</div>
                <div>{examSubjects.length}</div>
              </div>
              <div>
                <div className="font-medium">Total Max Marks</div>
                <div>{totalMaxMarks}</div>
              </div>
            </div>

            <div className="mt-4">
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="bg-blue-600 text-white text-sm px-4 py-2 rounded disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save marks'}
              </button>
            </div>
          </div>

          {students.length === 0 ? (
            <div className="text-sm text-gray-500">No students found for this batch.</div>
          ) : examSubjects.length === 0 ? (
            <div className="text-sm text-gray-500">No subjects found for this test.</div>
          ) : (
            <table className="min-w-full border text-sm">
              <thead className="bg-gray-100">
                <tr>
                  <th className="border px-2 py-1 text-left">#</th>
                  <th className="border px-2 py-1 text-left">Student</th>
                  {examSubjects.map((sub) => (
                    <th key={sub.id} className="border px-2 py-1 text-left">
                      {sub.subjects?.name || 'Subject'} / {sub.max_marks}
                    </th>
                  ))}
                  <th className="border px-2 py-1 text-left">Total Obtained</th>
                  <th className="border px-2 py-1 text-left">Total Max</th>
                </tr>
              </thead>
              <tbody>
                {students.map((student, index) => (
                  <tr key={student.id}>
                    <td className="border px-2 py-1">{index + 1}</td>
                    <td className="border px-2 py-1">
                      {student.name || student.school_name || 'Unnamed Student'}
                    </td>

                    {examSubjects.map((sub) => (
                      <td key={sub.id} className="border px-2 py-1">
                        <input
                          type="number"
                          min="0"
                          max={sub.max_marks}
                          className="border rounded px-2 py-1 text-sm w-24"
                          value={marksMap?.[student.id]?.[sub.subject_id] || ''}
                          onChange={(e) =>
                            handleMarkChange(student.id, sub.subject_id, e.target.value)
                          }
                        />
                      </td>
                    ))}

                    <td className="border px-2 py-1">{getStudentTotal(student.id)}</td>
                    <td className="border px-2 py-1">{totalMaxMarks}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </div>
  );
}
