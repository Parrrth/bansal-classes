// src/app/dashboard/admin/fees/[installmentId]/edit/page.tsx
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

type Student = {
  id: string;
  name: string | null;
  student_code: string | null;
};

export default function EditFeeInstallmentPage() {
  const params = useParams();
  const router = useRouter();
  const installmentId = params?.installmentId as string;

  const [students, setStudents] = useState<Student[]>([]);
  const [studentId, setStudentId] = useState('');
  const [installmentNo, setInstallmentNo] = useState('');
  const [label, setLabel] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [amount, setAmount] = useState('');
  const [status, setStatus] = useState('UNPAID');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const loadPage = async () => {
      if (!installmentId) return;

      try {
        setLoading(true);
        setMessage('');

        const studentResult = await supabase
          .from('students')
          .select('id, name, student_code')
          .order('name', { ascending: true });

        if (studentResult.error) {
          setMessage(`Failed to load students: ${studentResult.error.message}`);
          return;
        }

        setStudents((studentResult.data || []) as Student[]);

        const feeResult = await supabase
          .from('fee_installments')
          .select('id, student_id, installment_no, label, due_date, amount, status, paid_at')
          .eq('id', installmentId)
          .single();

        if (feeResult.error) {
          setMessage(`Failed to load installment: ${feeResult.error.message}`);
          return;
        }

        const item = feeResult.data as any;

        setStudentId(String(item?.student_id ?? ''));
        setInstallmentNo(String(item?.installment_no ?? ''));
        setLabel(String(item?.label ?? ''));
        setDueDate(String(item?.due_date ?? ''));
        setAmount(String(item?.amount ?? ''));
        setStatus(String(item?.status ?? 'UNPAID').toUpperCase());
      } catch (err) {
        console.log(err);
        setMessage('Unexpected error while loading installment.');
      } finally {
        setLoading(false);
      }
    };

    loadPage();
  }, [installmentId]);

  const handleSave = async () => {
    const cleanStudentId = String(studentId ?? '').trim();
    const cleanInstallmentNo = String(installmentNo ?? '').trim();
    const cleanLabel = String(label ?? '').trim();
    const cleanDueDate = String(dueDate ?? '').trim();
    const cleanAmount = String(amount ?? '').trim();
    const cleanStatus = String(status ?? 'UNPAID').trim().toUpperCase();

    if (!cleanStudentId) {
      setMessage('Please select a student.');
      return;
    }

    if (!cleanInstallmentNo) {
      setMessage('Please enter installment number.');
      return;
    }

    if (!cleanLabel) {
      setMessage('Please enter installment label.');
      return;
    }

    if (!cleanDueDate) {
      setMessage('Please select due date.');
      return;
    }

    if (!cleanAmount) {
      setMessage('Please enter amount.');
      return;
    }

    try {
      setSaving(true);
      setMessage('');

      const updateResult = await supabase
        .from('fee_installments')
        .update({
          student_id: cleanStudentId,
          installment_no: Number(cleanInstallmentNo),
          label: cleanLabel,
          due_date: cleanDueDate,
          amount: Number(cleanAmount),
          status: cleanStatus,
          paid_at: cleanStatus === 'PAID' ? new Date().toISOString() : null,
        })
        .eq('id', installmentId);

      if (updateResult.error) {
        setMessage(`Failed to update installment: ${updateResult.error.message}`);
        return;
      }

      setMessage('Installment updated successfully.');

      setTimeout(() => {
        router.push('/dashboard/admin/fees');
      }, 700);
    } catch (err) {
      console.log(err);
      setMessage('Unexpected error while updating installment.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-xl font-semibold">Edit Fee Installment</h1>
        <Link href="/dashboard/admin/fees" className="text-blue-600 hover:underline text-sm">
          Back to Fees
        </Link>
      </div>

      {message && (
        <div className="rounded bg-blue-50 border border-blue-200 px-3 py-2 text-sm text-blue-800">
          {message}
        </div>
      )}

      {loading ? (
        <div className="text-sm text-gray-500">Loading installment...</div>
      ) : (
        <div className="border rounded p-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="flex flex-col">
              <label className="text-sm font-medium mb-1">Student</label>
              <select
                className="border rounded px-2 py-1 text-sm"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
              >
                <option value="">Select student</option>
                {students.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.name || 'Unnamed Student'}{student.student_code ? ` (${student.student_code})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col">
              <label className="text-sm font-medium mb-1">Installment no.</label>
              <input
                type="number"
                className="border rounded px-2 py-1 text-sm"
                value={installmentNo}
                onChange={(e) => setInstallmentNo(e.target.value)}
              />
            </div>

            <div className="flex flex-col">
              <label className="text-sm font-medium mb-1">Label</label>
              <input
                type="text"
                className="border rounded px-2 py-1 text-sm"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
              />
            </div>

            <div className="flex flex-col">
              <label className="text-sm font-medium mb-1">Due date</label>
              <input
                type="date"
                className="border rounded px-2 py-1 text-sm"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>

            <div className="flex flex-col">
              <label className="text-sm font-medium mb-1">Amount</label>
              <input
                type="number"
                className="border rounded px-2 py-1 text-sm"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>

            <div className="flex flex-col">
              <label className="text-sm font-medium mb-1">Status</label>
              <select
                className="border rounded px-2 py-1 text-sm"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="UNPAID">UNPAID</option>
                <option value="PAID">PAID</option>
              </select>
            </div>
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
