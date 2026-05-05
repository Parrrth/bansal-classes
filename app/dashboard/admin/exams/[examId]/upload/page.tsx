// src/app/dashboard/admin/exams/[examId]/upload/page.tsx
// @ts-nocheck

'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL as string,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string
);

type ParsedRow = {
  student_id: string;
  subject_code: string;
  marks_obtained: string;
};

export default function ExamUploadPage() {
  const params = useParams();
  const examId = params?.examId as string;

  const [exam, setExam] = useState<any>(null);
  const [examSubjects, setExamSubjects] = useState<any[]>([]);
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [invalidRows, setInvalidRows] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    const loadPage = async () => {
      if (!examId) return;

      try {
        setLoading(true);
        setMessage('');

        const examResult = await supabase
          .from('exams')
          .select('id, name, date, max_marks')
          .eq('id', examId)
          .single();

        const examSubjectsResult = await supabase
          .from('exam_subjects')
          .select('subject_id, max_marks, subjects(id, name, code)')
          .eq('exam_id', examId);

        if (examResult.error) {
          setMessage(`Failed to load exam: ${examResult.error.message}`);
          return;
        }

        if (examSubjectsResult.error) {
          setMessage(`Failed to load exam subjects: ${examSubjectsResult.error.message}`);
          return;
        }

        setExam(examResult.data);
        setExamSubjects((examSubjectsResult.data || []) as any[]);
      } catch (err) {
        console.log(err);
        setMessage('Unexpected error while loading upload page.');
      } finally {
        setLoading(false);
      }
    };

    loadPage();
  }, [examId]);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setRows([]);
    setInvalidRows([]);
    setMessage('');

    try {
      const text = await file.text();
      const lines = text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

      if (lines.length === 0) {
        setMessage('CSV file is empty.');
        return;
      }

      const header = lines[0].split(',').map((h) => h.trim().toLowerCase());

      const validHeader =
        header.length >= 3 &&
        header[0] === 'student_id' &&
        header[1] === 'subject_code' &&
        header[2] === 'marks_obtained';

      if (!validHeader) {
        setMessage('CSV header must be: student_id,subject_code,marks_obtained');
        return;
      }

      const validRows: ParsedRow[] = [];
      const badRows: string[] = [];

      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(',').map((c) => c.trim());

        if (cols.length < 3 || !cols[0] || !cols[1] || !cols[2]) {
          badRows.push(lines[i]);
          continue;
        }

        validRows.push({
          student_id: cols[0],
          subject_code: cols[1].toUpperCase(),
          marks_obtained: cols[2],
        });
      }

      setRows(validRows);
      setInvalidRows(badRows);
      setMessage(`Parsed ${validRows.length} valid rows. ${badRows.length} invalid rows.`);
    } catch (err) {
      console.log(err);
      setMessage('Failed to read CSV file.');
    }
  };

  const handleImport = async () => {
    if (!examId || !exam) {
      setMessage('Exam not loaded.');
      return;
    }

    if (rows.length === 0) {
      setMessage('No valid rows to import.');
      return;
    }

    try {
      setImporting(true);
      setMessage('');

      const subjectCodeMap: Record<string, any> = {};
      examSubjects.forEach((row) => {
        const code = row?.subjects?.code;
        if (code) {
          subjectCodeMap[String(code).toUpperCase()] = row;
        }
      });

      const rowsToUpsert: any[] = [];
      const badRows: string[] = [];

      for (const row of rows) {
        const subjectMatch = subjectCodeMap[String(row.subject_code).toUpperCase()];
        if (!subjectMatch) {
          badRows.push(
            `${row.student_id},${row.subject_code},${row.marks_obtained} -> subject not part of this exam`
          );
          continue;
        }

        const marks = parseFloat(row.marks_obtained);
        if (Number.isNaN(marks)) {
          badRows.push(
            `${row.student_id},${row.subject_code},${row.marks_obtained} -> invalid marks`
          );
          continue;
        }

        if (marks < 0 || marks > Number(subjectMatch.max_marks || 0)) {
          badRows.push(
            `${row.student_id},${row.subject_code},${row.marks_obtained} -> marks out of range`
          );
          continue;
        }

        rowsToUpsert.push({
          exam_id: examId,
          student_id: row.student_id,
          subject_id: subjectMatch.subject_id,
          marks_obtained: marks,
        });
      }

      if (badRows.length > 0) {
        setInvalidRows(badRows);
      }

      if (rowsToUpsert.length === 0) {
        setMessage('No valid rows available after validation.');
        setImporting(false);
        return;
      }

      const saveResult = await supabase
        .from('marks')
        .upsert(rowsToUpsert, {
          onConflict: 'exam_id,student_id,subject_id',
        });

      if (saveResult.error) {
        setMessage(`Failed to import marks: ${saveResult.error.message}`);
        return;
      }

      setMessage(`Imported ${rowsToUpsert.length} rows successfully.`);
    } catch (err) {
      console.log(err);
      setMessage('Unexpected error while importing marks.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-xl font-semibold">Upload Multi-Subject Marks CSV</h1>
        <div className="flex gap-3 text-sm">
          <Link href="/dashboard/admin/exams" className="text-blue-600 hover:underline">
            Back to Exams
          </Link>
          <Link
            href={`/dashboard/admin/exams/${examId}/marks`}
            className="text-blue-600 hover:underline"
          >
            Go to Marks Page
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
          <div className="border rounded p-4 space-y-2 text-sm">
            <div><span className="font-medium">Exam:</span> {exam.name || '-'}</div>
            <div><span className="font-medium">Date:</span> {exam.date || '-'}</div>
            <div><span className="font-medium">Total max marks:</span> {exam.max_marks ?? '-'}</div>
            <div>
              <span className="font-medium">Subjects in this exam:</span>{' '}
              {examSubjects.map((row) => `${row?.subjects?.name || 'Subject'} (${row?.subjects?.code || '-'}/${row.max_marks})`).join(', ')}
            </div>
          </div>

          <div className="border rounded p-4 space-y-4">
            <div className="text-sm font-medium">CSV format</div>

            <pre className="bg-gray-100 p-3 rounded text-sm overflow-auto">
{`student_id,subject_code,marks_obtained
student-uuid-1,BIO,7
student-uuid-1,CHE,8
student-uuid-1,MATH,23
student-uuid-2,BIO,9`}
            </pre>

            <div className="text-sm text-gray-600">
              Subject code must match the code in your subjects table.
            </div>

            <input
              type="file"
              accept=".csv"
              onChange={handleFileChange}
              className="text-sm"
            />

            {fileName && (
              <div className="text-sm text-gray-700">Selected file: {fileName}</div>
            )}

            <button
              type="button"
              onClick={handleImport}
              disabled={importing || rows.length === 0}
              className="bg-blue-600 text-white text-sm px-4 py-2 rounded disabled:opacity-60"
            >
              {importing ? 'Importing...' : 'Import marks'}
            </button>
          </div>

          <div className="border rounded p-4">
            <h2 className="text-lg font-medium mb-3">Parsed rows</h2>

            {rows.length === 0 ? (
              <div className="text-sm text-gray-500">No valid rows parsed yet.</div>
            ) : (
              <table className="min-w-full border text-sm">
                <thead className="bg-gray-100">
                  <tr>
                    <th className="border px-2 py-1 text-left">#</th>
                    <th className="border px-2 py-1 text-left">Student ID</th>
                    <th className="border px-2 py-1 text-left">Subject Code</th>
                    <th className="border px-2 py-1 text-left">Marks</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={`${row.student_id}-${row.subject_code}-${index}`}>
                      <td className="border px-2 py-1">{index + 1}</td>
                      <td className="border px-2 py-1">{row.student_id}</td>
                      <td className="border px-2 py-1">{row.subject_code}</td>
                      <td className="border px-2 py-1">{row.marks_obtained}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {invalidRows.length > 0 && (
            <div className="border rounded p-4">
              <h2 className="text-lg font-medium mb-3">Invalid rows</h2>
              <ul className="list-disc pl-5 text-sm text-red-600 space-y-1">
                {invalidRows.map((row, index) => (
                  <li key={index}>{row}</li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}
