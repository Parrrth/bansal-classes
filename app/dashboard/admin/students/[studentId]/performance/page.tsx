// src/app/dashboard/admin/students/[studentId]/performance/page.tsx
// @ts-nocheck

'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import StudentPerformanceChart from '@/components/charts/StudentPerformanceChart';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL as string,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string
);

export default function StudentPerformancePage() {
  const params = useParams();
  const router = useRouter();
  const studentId = params?.studentId as string;

  const [student, setStudent] = useState<any>(null);
  const [chartData, setChartData] = useState<any[]>([]);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const totalTests = useMemo(() => chartData.length, [chartData]);

  useEffect(() => {
    const loadPage = async () => {
      if (!studentId) return;

      try {
        setLoading(true);
        setMessage('');

        const authResult = await supabase.auth.getUser();

        if (authResult.error || !authResult.data?.user) {
          setMessage('You must be logged in.');
          return;
        }

        const roleResult = await supabase
          .from('users')
          .select('role')
          .eq('id', authResult.data.user.id)
          .single();

        if (roleResult.error || !roleResult.data) {
          setMessage('Unable to verify user role.');
          return;
        }

        const role = String(roleResult.data.role || '').toUpperCase();
        if (role !== 'ADMIN') {
          setMessage('Only admin users can access this page.');
          return;
        }

        const studentResult = await supabase
          .from('students')
          .select('id, name, school_name, batch_id')
          .eq('id', studentId)
          .single();

        if (studentResult.error) {
          setMessage(`Failed to load student: ${studentResult.error.message}`);
          return;
        }

        const studentData = studentResult.data as any;
        setStudent(studentData);

        const marksResult = await supabase
          .from('marks')
          .select(`
            exam_id,
            subject_id,
            marks_obtained,
            exams(id, name, date),
            subjects(id, name)
          `)
          .eq('student_id', studentId);

        if (marksResult.error) {
          setMessage(`Failed to load marks: ${marksResult.error.message}`);
          return;
        }

        const rows = (marksResult.data || []) as any[];
        const grouped: Record<string, any> = {};

        rows.forEach((row) => {
          const examId = row.exam_id;

          if (!grouped[examId]) {
            grouped[examId] = {
              exam_id: examId,
              test_name: row.exams?.name || 'Test',
              date: row.exams?.date || '',
              total_obtained: 0,
              total_max: 0,
            };
          }

          const subjectName = row.subjects?.name || 'Subject';
          const marks = Number(row.marks_obtained || 0);

          grouped[examId][subjectName] = marks;
          grouped[examId].total_obtained += marks;
        });

        const examIds = Object.keys(grouped);

        if (examIds.length > 0) {
          const examSubjectsResult = await supabase
            .from('exam_subjects')
            .select('exam_id, max_marks')
            .in('exam_id', examIds);

          if (examSubjectsResult.error) {
            setMessage(`Failed to load exam subject totals: ${examSubjectsResult.error.message}`);
            return;
          }

          ((examSubjectsResult.data || []) as any[]).forEach((row) => {
            if (!grouped[row.exam_id]) return;
            grouped[row.exam_id].total_max += Number(row.max_marks || 0);
          });
        }

        const finalData = Object.values(grouped).sort((a: any, b: any) =>
          String(a.date || '').localeCompare(String(b.date || ''))
        );

        setChartData(finalData);
      } catch (err) {
        console.log(err);
        setMessage('Unexpected error while loading performance page.');
      } finally {
        setLoading(false);
      }
    };

    loadPage();
  }, [studentId]);

  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center gap-4">
        <h1 className="text-xl font-semibold">Student Performance</h1>
        <div className="flex gap-3">
          <Link href="/dashboard/admin/students" className="text-blue-600 hover:underline text-sm">
            Back to Students
          </Link>
          <button
            type="button"
            onClick={() => router.refresh()}
            className="text-sm border rounded px-3 py-1"
          >
            Refresh
          </button>
        </div>
      </div>

      {message && (
        <div className="rounded bg-blue-50 border border-blue-200 px-3 py-2 text-sm text-blue-800">
          {message}
        </div>
      )}

      {loading ? (
        <div className="text-sm text-gray-500">Loading performance...</div>
      ) : !student ? (
        <div className="text-sm text-gray-500">Student not found.</div>
      ) : (
        <>
          <div className="border rounded p-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div>
                <div className="font-medium">Student</div>
                <div>{student.name || student.school_name || '-'}</div>
              </div>
              <div>
                <div className="font-medium">Tests Available</div>
                <div>{totalTests}</div>
              </div>
              <div>
                <div className="font-medium">Chart Type</div>
                <div>Total + Subject-wise marks trend</div>
              </div>
            </div>
          </div>

          <div className="border rounded p-4">
            <h2 className="text-lg font-medium mb-4">Performance Trend</h2>
            <StudentPerformanceChart data={chartData} />
          </div>

          {chartData.length > 0 && (
            <div className="border rounded p-4 overflow-auto">
              <h2 className="text-lg font-medium mb-4">Test Summary</h2>
              <table className="min-w-full border text-sm">
                <thead className="bg-gray-100">
                  <tr>
                    <th className="border px-2 py-1 text-left">Test</th>
                    <th className="border px-2 py-1 text-left">Date</th>
                    <th className="border px-2 py-1 text-left">Total Obtained</th>
                    <th className="border px-2 py-1 text-left">Total Max</th>
                  </tr>
                </thead>
                <tbody>
                  {chartData.map((row, index) => (
                    <tr key={index}>
                      <td className="border px-2 py-1">{row.test_name}</td>
                      <td className="border px-2 py-1">{row.date || '-'}</td>
                      <td className="border px-2 py-1">{row.total_obtained}</td>
                      <td className="border px-2 py-1">{row.total_max}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
