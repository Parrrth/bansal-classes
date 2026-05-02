// src/app/dashboard/student/page.tsx
// @ts-nocheck

'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL as string,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string
);

export default function StudentDashboardPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [student, setStudent] = useState<any>(null);
  const [message, setMessage] = useState('');
  const [attendanceSummary, setAttendanceSummary] = useState({
    total: 0,
    present: 0,
    absent: 0,
  });

  useEffect(() => {
    async function loadStudent() {
      try {
        setLoading(true);
        setMessage('');

        const userResponse = await supabase.auth.getUser();
        const user = userResponse.data.user;

        if (!user) {
          router.push('/login/student');
          return;
        }

        const studentResult = await supabase
          .from('students')
          .select(
            'id, name, student_code, class_level, stream, login_email, is_login_enabled, must_change_password, account_status'
          )
          .eq('auth_user_id', user.id)
          .maybeSingle();

        if (studentResult.error || !studentResult.data) {
          router.push('/login/student');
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

        setStudent(studentData);

        const attendanceResult = await supabase
          .from('attendance')
          .select('status')
          .eq('student_id', studentData.id);

        if (!attendanceResult.error) {
          const rows = attendanceResult.data || [];
          const present = rows.filter(
            (row: any) => String(row.status || '').toUpperCase() === 'PRESENT'
          ).length;
          const absent = rows.filter(
            (row: any) => String(row.status || '').toUpperCase() === 'ABSENT'
          ).length;

          setAttendanceSummary({
            total: rows.length,
            present,
            absent,
          });
        }

      } catch (error) {
        console.log(error);
        setMessage('Failed to load student dashboard.');
      } finally {
        setLoading(false);
      }
    }

    loadStudent();
  }, [router]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/login/student');
  };

  if (loading) {
    return <div className="p-4 text-sm text-gray-600">Loading student dashboard...</div>;
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-semibold">Student Dashboard</h1>
          <p className="text-sm text-gray-600">
            Welcome, {student?.name || 'Student'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="border rounded px-3 py-2 text-sm hover:bg-gray-50"
        >
          Logout
        </button>
      </div>

      {message && (
        <div className="rounded bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-800">
          {message}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="border rounded p-4 space-y-1">
          <h2 className="text-sm font-medium text-gray-700">Attendance Summary</h2>
          <p className="text-sm"><span className="font-medium">Total:</span> {attendanceSummary.total}</p>
          <p className="text-sm text-green-700"><span className="font-medium">Present:</span> {attendanceSummary.present}</p>
          <p className="text-sm text-red-700"><span className="font-medium">Absent:</span> {attendanceSummary.absent}</p>
        </div>

        <div className="border rounded p-4 space-y-1 md:col-span-2">
          <h2 className="text-sm font-medium text-gray-700">Student Profile</h2>
          <div className="text-sm text-gray-700 space-y-1">
            <p><span className="font-medium">Name:</span> {student?.name || '-'}</p>
            <p><span className="font-medium">Student Code:</span> {student?.student_code || '-'}</p>
            <p><span className="font-medium">Class:</span> {student?.class_level || '-'}</p>
            <p><span className="font-medium">Stream:</span> {student?.stream || '-'}</p>
            <p><span className="font-medium">Login Email:</span> {student?.login_email || '-'}</p>
          </div>
        </div>
      </div>

      <div className="border rounded p-4 space-y-3">
        <h2 className="text-lg font-medium">Modules</h2>

        <div className="flex flex-wrap gap-3">
          <a
            href="/dashboard/student/fees"
            className="border rounded px-3 py-2 text-sm hover:bg-gray-50"
          >
            Fees
          </a>

          <a
            href="/dashboard/student/attendance"
            className="border rounded px-3 py-2 text-sm hover:bg-gray-50"
          >
            Attendance
          </a>

          <button
            type="button"
            className="border rounded px-3 py-2 text-sm text-gray-500 cursor-not-allowed"
            disabled
          >
            Marks
          </button>

          <button
            type="button"
            className="border rounded px-3 py-2 text-sm text-gray-500 cursor-not-allowed"
            disabled
          >
            Resources
          </button>
        </div>

        <div className="text-sm text-gray-700 space-y-1">
          <p>Fees and attendance modules are connected.</p>
          <p>Marks and resources can be added next in the same student-wise pattern.</p>
        </div>
      </div>
    </div>
  );
}
