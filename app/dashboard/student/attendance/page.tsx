// src/app/dashboard/student/attendance/page.tsx
// @ts-nocheck

'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL as string,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string
);

type Student = {
  id: string;
  name: string | null;
  student_code: string | null;
  class_level: string | null;
  stream: string | null;
};

type AttendanceRow = {
  date: string;
  lecture_slot: string | null;
  status: string | null;
};

export default function StudentAttendancePage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [student, setStudent] = useState<Student | null>(null);
  const [rows, setRows] = useState<AttendanceRow[]>([]);
  const [message, setMessage] = useState('');

  useEffect(() => {
    async function loadAttendance() {
      try {
        setLoading(true);
        setMessage('');

        const userResult = await supabase.auth.getUser();
        const user = userResult.data.user;

        if (!user) {
          router.push('/login/student');
          return;
        }

        const studentResult = await supabase
          .from('students')
          .select(
            'id, name, student_code, class_level, stream, is_login_enabled, must_change_password, account_status'
          )
          .eq('auth_user_id', user.id)
          .maybeSingle();

        if (studentResult.error) {
          setMessage(`Failed to load student profile: ${studentResult.error.message}`);
          return;
        }

        if (!studentResult.data) {
          setMessage('No student record is linked to this login.');
          return;
        }

        const studentData = studentResult.data;

        if (!studentData.is_login_enabled) {
          await supabase.auth.signOut();
          router.push('/login/student');
          return;
        }

        if (String(studentData.account_status || '').toUpperCase() !== 'ACTIVE') {
          await supabase.auth.signOut();
          router.push('/login/student');
          return;
        }

        if (studentData.must_change_password) {
          router.push('/dashboard/student/change-password');
          return;
        }

        setStudent({
          id: studentData.id,
          name: studentData.name,
          student_code: studentData.student_code,
          class_level: studentData.class_level,
          stream: studentData.stream,
        });

        const attendanceResult = await supabase
          .from('attendance')
          .select('date, lecture_slot, status')
          .eq('student_id', studentData.id)
          .order('date', { ascending: false })
          .order('lecture_slot', { ascending: true });

        if (attendanceResult.error) {
          setMessage(`Failed to load attendance: ${attendanceResult.error.message}`);
          setRows([]);
          return;
        }

        setRows((attendanceResult.data || []) as AttendanceRow[]);
      } catch (error) {
        console.log(error);
        setMessage('Unexpected error while loading attendance.');
      } finally {
        setLoading(false);
      }
    }

    loadAttendance();
  }, [router]);

  const presentCount = rows.filter(
    (row) => String(row.status || '').toUpperCase() === 'PRESENT'
  ).length;

  const absentCount = rows.filter(
    (row) => String(row.status || '').toUpperCase() === 'ABSENT'
  ).length;

  if (loading) {
    return <div className="p-4 text-sm text-gray-600">Loading attendance...</div>;
  }

  return (
    <div className="p-4 space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Attendance</h1>
        <p className="text-sm text-gray-600">
          {student
            ? `${student.name || 'Student'} • ${student.student_code || '-'}`
            : 'Student attendance'}
        </p>
      </div>

      {message && (
        <div className="rounded bg-blue-50 border border-blue-200 px-3 py-2 text-sm text-blue-800">
          {message}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="border rounded p-4">
          <div className="text-sm font-medium text-gray-700 mb-2">Summary</div>
          <div className="text-sm">Total records: {rows.length}</div>
          <div className="text-sm text-green-700">Present: {presentCount}</div>
          <div className="text-sm text-red-700">Absent: {absentCount}</div>
        </div>

        <div className="border rounded p-4 md:col-span-2 text-sm text-gray-700">
          Attendance will appear here once the institute/admin saves it for your batch,
          date, and lecture slot.
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="text-sm text-gray-500">No attendance records found yet.</div>
      ) : (
        <table className="min-w-full border text-sm">
          <thead className="bg-gray-100">
            <tr>
              <th className="border px-2 py-1 text-left">#</th>
              <th className="border px-2 py-1 text-left">Date</th>
              <th className="border px-2 py-1 text-left">Lecture Slot</th>
              <th className="border px-2 py-1 text-left">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => {
              const statusUpper = String(row.status || '').toUpperCase();

              return (
                <tr key={`${row.date}-${row.lecture_slot || 'default'}-${index}`}>
                  <td className="border px-2 py-1">{index + 1}</td>
                  <td className="border px-2 py-1">{row.date || '-'}</td>
                  <td className="border px-2 py-1">{row.lecture_slot || 'Default'}</td>
                  <td className="border px-2 py-1">{statusUpper || '-'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
