// src/app/dashboard/admin/batches/page.tsx
// @ts-nocheck

'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL as string,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string
);

type Batch = {
  id: string;
  name: string | null;
  academic_year: string | null;
};

type StudentCountMap = Record<string, number>;

export default function AdminBatchesPage() {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [studentCountMap, setStudentCountMap] = useState<StudentCountMap>({});
  const [message, setMessage] = useState('');

  const [name, setName] = useState('');
  const [academicYear, setAcademicYear] = useState('');

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingBatchId, setDeletingBatchId] = useState('');

  const loadData = async () => {
    try {
      setLoading(true);
      setMessage('');

      const batchResult = await supabase
        .from('batches')
        .select('id, name, academic_year')
        .order('name', { ascending: true });

      if (batchResult.error) {
        setMessage(`Failed to load batches: ${batchResult.error.message}`);
        setBatches([]);
        return;
      }

      const batchRows = (batchResult.data || []) as Batch[];
      setBatches(batchRows);

      const studentResult = await supabase
        .from('students')
        .select('id, batch_id');

      if (studentResult.error) {
        setMessage(`Loaded batches, but failed to load student counts: ${studentResult.error.message}`);
        setStudentCountMap({});
        return;
      }

      const counts: StudentCountMap = {};
      ((studentResult.data || []) as any[]).forEach((student) => {
        const batchId = String(student?.batch_id ?? '');
        if (!batchId) return;
        counts[batchId] = (counts[batchId] || 0) + 1;
      });

      setStudentCountMap(counts);
    } catch (err) {
      console.log(err);
      setMessage('Unexpected error while loading batches.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAddBatch = async () => {
    const cleanName = String(name ?? '').trim();
    const cleanAcademicYear = String(academicYear ?? '').trim();

    if (!cleanName) {
      setMessage('Please enter batch name.');
      return;
    }

    try {
      setSaving(true);
      setMessage('');

      const insertResult = await supabase.from('batches').insert([
        {
          name: cleanName,
          academic_year: cleanAcademicYear || null,
        },
      ]);

      if (insertResult.error) {
        setMessage(`Failed to add batch: ${insertResult.error.message}`);
        return;
      }

      setName('');
      setAcademicYear('');

      await loadData();
      setMessage('Batch added successfully.');
    } catch (err) {
      console.log(err);
      setMessage('Unexpected error while adding batch.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBatch = async (batch: Batch) => {
    const batchId = String(batch?.id ?? '');
    const studentCount = studentCountMap[batchId] || 0;

    if (studentCount > 0) {
      setMessage(`Cannot delete "${batch.name || 'batch'}" because ${studentCount} student(s) are still linked to it.`);
      return;
    }

    const confirmed = window.confirm(
      `Delete batch "${batch.name || 'Unnamed Batch'}"? This cannot be undone.`
    );

    if (!confirmed) return;

    try {
      setDeletingBatchId(batchId);
      setMessage('');

      const deleteResult = await supabase
        .from('batches')
        .delete()
        .eq('id', batchId);

      if (deleteResult.error) {
        setMessage(`Failed to delete batch: ${deleteResult.error.message}`);
        return;
      }

      await loadData();
      setMessage('Batch deleted successfully.');
    } catch (err) {
      console.log(err);
      setMessage('Unexpected error while deleting batch.');
    } finally {
      setDeletingBatchId('');
    }
  };

  return (
    <div className="p-4 space-y-4">
      <h1 className="text-xl font-semibold">Batches</h1>

      {message && (
        <div className="rounded bg-blue-50 border border-blue-200 px-3 py-2 text-sm text-blue-800">
          {message}
        </div>
      )}

      <div className="border rounded p-4 space-y-4">
        <h2 className="text-lg font-medium">Add batch</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col">
            <label className="text-sm font-medium mb-1">Batch name</label>
            <input
              type="text"
              className="border rounded px-2 py-1 text-sm"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. 10th Foundation"
            />
          </div>

          <div className="flex flex-col">
            <label className="text-sm font-medium mb-1">Academic year</label>
            <input
              type="text"
              className="border rounded px-2 py-1 text-sm"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              placeholder="e.g. 2026-27"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={handleAddBatch}
          disabled={saving}
          className="bg-blue-600 text-white text-sm px-4 py-2 rounded disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Add batch'}
        </button>
      </div>

      <div className="border rounded p-4">
        <h2 className="text-lg font-medium mb-4">All batches</h2>

        {loading ? (
          <div className="text-sm text-gray-500">Loading batches...</div>
        ) : batches.length === 0 ? (
          <div className="text-sm text-gray-500">No batches found.</div>
        ) : (
          <div className="overflow-auto">
            <table className="min-w-full border text-sm">
              <thead className="bg-gray-100">
                <tr>
                  <th className="border px-2 py-1 text-left">#</th>
                  <th className="border px-2 py-1 text-left">Name</th>
                  <th className="border px-2 py-1 text-left">Academic Year</th>
                  <th className="border px-2 py-1 text-left">Students</th>
                  <th className="border px-2 py-1 text-left">Actions</th>
                </tr>
              </thead>
              <tbody>
                {batches.map((batch, index) => {
                  const batchId = String(batch?.id ?? '');
                  const studentCount = studentCountMap[batchId] || 0;

                  return (
                    <tr key={batchId}>
                      <td className="border px-2 py-1">{index + 1}</td>
                      <td className="border px-2 py-1">{batch.name || '-'}</td>
                      <td className="border px-2 py-1">{batch.academic_year || '-'}</td>
                      <td className="border px-2 py-1">{studentCount}</td>
                      <td className="border px-2 py-1">
                        <div className="flex gap-3 flex-wrap">
                          <Link
                            href={`/dashboard/admin/batches/${batchId}/edit`}
                            className="text-green-600 hover:underline"
                          >
                            Edit
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDeleteBatch(batch)}
                            disabled={deletingBatchId === batchId}
                            className="text-red-600 hover:underline disabled:opacity-60"
                          >
                            {deletingBatchId === batchId ? 'Deleting...' : 'Delete'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
