// src/app/dashboard/admin/fees/page.tsx
// @ts-nocheck

'use client';

import { useEffect, useMemo, useState } from 'react';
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
  batch_id: string | null;
};

type FeeInstallment = {
  id: string;
  student_id: string;
  installment_no: number | null;
  label: string | null;
  due_date: string | null;
  amount: number | null;
  status: string | null;
  paid_at: string | null;
  created_at: string | null;
  updated_at: string | null;
};

export default function AdminFeesPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [installments, setInstallments] = useState<FeeInstallment[]>([]);
  const [message, setMessage] = useState('');

  const [studentId, setStudentId] = useState('');
  const [installmentNo, setInstallmentNo] = useState('');
  const [label, setLabel] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [amount, setAmount] = useState('');
  const [status, setStatus] = useState('UNPAID');

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState('');
  const [deletingId, setDeletingId] = useState('');

  const [filterStudentId, setFilterStudentId] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  const studentMap = useMemo(() => {
    const map: Record<string, Student> = {};
    students.forEach((student) => {
      map[student.id] = student;
    });
    return map;
  }, [students]);

  const loadData = async () => {
    try {
      setLoading(true);
      setMessage('');

      const studentResult = await supabase
        .from('students')
        .select('id, name, student_code, batch_id')
        .order('name', { ascending: true });

      if (studentResult.error) {
        setMessage(`Failed to load students: ${studentResult.error.message}`);
        setStudents([]);
        return;
      }

      const studentRows = (studentResult.data || []) as Student[];
      setStudents(studentRows);

      if (studentRows.length > 0) {
        setStudentId((prev) => prev || studentRows[0].id);
      }

      const feeResult = await supabase
        .from('fee_installments')
        .select('id, student_id, installment_no, label, due_date, amount, status, paid_at, created_at, updated_at')
        .order('due_date', { ascending: false });

      if (feeResult.error) {
        setMessage(`Failed to load fee installments: ${feeResult.error.message}`);
        setInstallments([]);
        return;
      }

      setInstallments((feeResult.data || []) as FeeInstallment[]);
    } catch (err) {
      console.log(err);
      setMessage('Unexpected error while loading fees page.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAddInstallment = async () => {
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

      const finalPaidAt = cleanStatus === 'PAID' ? new Date().toISOString() : null;

      const insertResult = await supabase.from('fee_installments').insert([
        {
          student_id: cleanStudentId,
          installment_no: Number(cleanInstallmentNo),
          label: cleanLabel,
          due_date: cleanDueDate,
          amount: Number(cleanAmount),
          status: cleanStatus,
          paid_at: finalPaidAt,
        },
      ]);

      if (insertResult.error) {
        setMessage(`Failed to add installment: ${insertResult.error.message}`);
        return;
      }

      setInstallmentNo('');
      setLabel('');
      setDueDate('');
      setAmount('');
      setStatus('UNPAID');

      await loadData();
      setMessage('Fee installment added successfully.');
    } catch (err) {
      console.log(err);
      setMessage('Unexpected error while adding installment.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (item: FeeInstallment) => {
    try {
      setTogglingId(item.id);
      setMessage('');

      const nextStatus = String(item.status ?? '').toUpperCase() === 'PAID' ? 'UNPAID' : 'PAID';

      const updateResult = await supabase
        .from('fee_installments')
        .update({
          status: nextStatus,
          paid_at: nextStatus === 'PAID' ? new Date().toISOString() : null,
        })
        .eq('id', item.id);

      if (updateResult.error) {
        setMessage(`Failed to update fee status: ${updateResult.error.message}`);
        return;
      }

      await loadData();
      setMessage(`Installment marked ${nextStatus}.`);
    } catch (err) {
      console.log(err);
      setMessage('Unexpected error while updating fee status.');
    } finally {
      setTogglingId('');
    }
  };

  const handleDeleteInstallment = async (item: FeeInstallment) => {
    const confirmed = window.confirm(
      `Delete installment "${item.label || 'Installment'}" for this student?`
    );

    if (!confirmed) return;

    try {
      setDeletingId(item.id);
      setMessage('');

      const deleteResult = await supabase
        .from('fee_installments')
        .delete()
        .eq('id', item.id);

      if (deleteResult.error) {
        setMessage(`Failed to delete installment: ${deleteResult.error.message}`);
        return;
      }

      await loadData();
      setMessage('Installment deleted successfully.');
    } catch (err) {
      console.log(err);
      setMessage('Unexpected error while deleting installment.');
    } finally {
      setDeletingId('');
    }
  };

  const filteredInstallments = useMemo(() => {
    return installments.filter((item) => {
      const matchesStudent = !filterStudentId || item.student_id === filterStudentId;
      const matchesStatus =
        !filterStatus || String(item.status ?? '').toUpperCase() === String(filterStatus).toUpperCase();

      return matchesStudent && matchesStatus;
    });
  }, [installments, filterStudentId, filterStatus]);

  const getStudentLabel = (studentIdValue: string) => {
    const student = studentMap[studentIdValue];
    if (!student) return 'Unknown Student';
    return `${student.name || 'Unnamed Student'}${student.student_code ? ` (${student.student_code})` : ''}`;
  };

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h1 className="text-xl font-semibold">Fees</h1>
        <div className="text-sm text-gray-600">
          Total installments: <span className="font-medium">{filteredInstallments.length}</span>
        </div>
      </div>

      {message && (
        <div className="rounded bg-blue-50 border border-blue-200 px-3 py-2 text-sm text-blue-800">
          {message}
        </div>
      )}

      <div className="border rounded p-4 space-y-4">
        <h2 className="text-lg font-medium">Add fee installment</h2>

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
              placeholder="e.g. 1"
            />
          </div>

          <div className="flex flex-col">
            <label className="text-sm font-medium mb-1">Label</label>
            <input
              type="text"
              className="border rounded px-2 py-1 text-sm"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. April"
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
              placeholder="e.g. 5000"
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
          onClick={handleAddInstallment}
          disabled={saving}
          className="bg-blue-600 text-white text-sm px-4 py-2 rounded disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Add installment'}
        </button>
      </div>

      <div className="border rounded p-4 space-y-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <h2 className="text-lg font-medium">All installments</h2>
          <button
            type="button"
            onClick={() => {
              setFilterStudentId('');
              setFilterStatus('');
            }}
            className="text-sm text-gray-600 hover:underline"
          >
            Clear filters
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col">
            <label className="text-sm font-medium mb-1">Filter by student</label>
            <select
              className="border rounded px-2 py-1 text-sm"
              value={filterStudentId}
              onChange={(e) => setFilterStudentId(e.target.value)}
            >
              <option value="">All students</option>
              {students.map((student) => (
                <option key={student.id} value={student.id}>
                  {student.name || 'Unnamed Student'}{student.student_code ? ` (${student.student_code})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col">
            <label className="text-sm font-medium mb-1">Filter by status</label>
            <select
              className="border rounded px-2 py-1 text-sm"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
            >
              <option value="">All statuses</option>
              <option value="PAID">PAID</option>
              <option value="UNPAID">UNPAID</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="text-sm text-gray-500">Loading installments...</div>
        ) : filteredInstallments.length === 0 ? (
          <div className="text-sm text-gray-500">No fee installments found.</div>
        ) : (
          <div className="overflow-auto">
            <table className="min-w-full border text-sm">
              <thead className="bg-gray-100">
                <tr>
                  <th className="border px-2 py-1 text-left">#</th>
                  <th className="border px-2 py-1 text-left">Student</th>
                  <th className="border px-2 py-1 text-left">Installment</th>
                  <th className="border px-2 py-1 text-left">Label</th>
                  <th className="border px-2 py-1 text-left">Due Date</th>
                  <th className="border px-2 py-1 text-left">Amount</th>
                  <th className="border px-2 py-1 text-left">Status</th>
                  <th className="border px-2 py-1 text-left">Paid At</th>
                  <th className="border px-2 py-1 text-left">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredInstallments.map((item, index) => (
                  <tr key={item.id}>
                    <td className="border px-2 py-1">{index + 1}</td>
                    <td className="border px-2 py-1">{getStudentLabel(item.student_id)}</td>
                    <td className="border px-2 py-1">{item.installment_no ?? '-'}</td>
                    <td className="border px-2 py-1">{item.label || '-'}</td>
                    <td className="border px-2 py-1">{item.due_date || '-'}</td>
                    <td className="border px-2 py-1">{item.amount ?? '-'}</td>
                    <td className="border px-2 py-1">{item.status || '-'}</td>
                    <td className="border px-2 py-1">{item.paid_at ? new Date(item.paid_at).toLocaleString() : '-'}</td>
                    <td className="border px-2 py-1">
                      <div className="flex gap-3 flex-wrap">
                        <Link
                          href={`/dashboard/admin/fees/${item.id}/edit`}
                          className="text-green-600 hover:underline"
                        >
                          Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(item)}
                          disabled={togglingId === item.id}
                          className="text-blue-600 hover:underline disabled:opacity-60"
                        >
                          {togglingId === item.id
                            ? 'Updating...'
                            : String(item.status ?? '').toUpperCase() === 'PAID'
                            ? 'Mark unpaid'
                            : 'Mark paid'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteInstallment(item)}
                          disabled={deletingId === item.id}
                          className="text-red-600 hover:underline disabled:opacity-60"
                        >
                          {deletingId === item.id ? 'Deleting...' : 'Delete'}
                        </button>
                      </div>
                    </td>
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
