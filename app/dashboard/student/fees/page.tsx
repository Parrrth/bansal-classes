// src/app/dashboard/student/fees/page.tsx
// @ts-nocheck

'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL as string,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string
);

export default function StudentFeesPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [student, setStudent] = useState<any>(null);
  const [installments, setInstallments] = useState<any[]>([]);
  const [message, setMessage] = useState('');

  useEffect(() => {
    async function loadFeesPage() {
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
          .select('id, name, student_code, auth_user_id, is_login_enabled, account_status, must_change_password')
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

        const installmentsResult = await supabase
          .from('fee_installments')
          .select('*')
          .eq('student_id', studentData.id)
          .order('due_date', { ascending: true });

        if (installmentsResult.error) {
          setMessage(`Failed to load fee installments: ${installmentsResult.error.message}`);
          return;
        }

        setInstallments(installmentsResult.data || []);
      } catch (error) {
        console.log(error);
        setMessage('Failed to load student fees page.');
      } finally {
        setLoading(false);
      }
    }

    loadFeesPage();
  }, [router]);

  if (loading) {
    return <div className="p-4 text-sm text-gray-600">Loading fees...</div>;
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-semibold">My Fees</h1>
          <p className="text-sm text-gray-600">
            Student: {student?.name || '-'} ({student?.student_code || '-'})
          </p>
        </div>

        <a
          href="/dashboard/student"
          className="border rounded px-3 py-2 text-sm hover:bg-gray-50"
        >
          Back to Dashboard
        </a>
      </div>

      {message && (
        <div className="rounded bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-800">
          {message}
        </div>
      )}

      <div className="border rounded p-4">
        <h2 className="text-lg font-medium mb-3">Fee Installments</h2>

        {installments.length === 0 ? (
          <div className="text-sm text-gray-500">No fee installments found.</div>
        ) : (
          <div className="overflow-auto">
            <table className="min-w-full border text-sm">
              <thead className="bg-gray-100">
                <tr>
                  <th className="border px-2 py-1 text-left">#</th>
                  <th className="border px-2 py-1 text-left">Installment</th>
                  <th className="border px-2 py-1 text-left">Amount</th>
                  <th className="border px-2 py-1 text-left">Due Date</th>
                  <th className="border px-2 py-1 text-left">Status</th>
                  <th className="border px-2 py-1 text-left">Notes</th>
                </tr>
              </thead>
              <tbody>
                {installments.map((item, index) => (
                  <tr key={item.id}>
                    <td className="border px-2 py-1">{index + 1}</td>
                    <td className="border px-2 py-1">{item.installment_no ?? '-'}</td>
                    <td className="border px-2 py-1">{item.amount ?? '-'}</td>
                    <td className="border px-2 py-1">{item.due_date ?? '-'}</td>
                    <td className="border px-2 py-1">{item.status ?? '-'}</td>
                    <td className="border px-2 py-1">{item.notes ?? '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
