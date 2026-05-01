// src/app/dashboard/admin/batches/[batchId]/edit/page.tsx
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

export default function EditBatchPage() {
  const params = useParams();
  const router = useRouter();
  const batchId = params?.batchId as string;

  const [name, setName] = useState('');
  const [academicYear, setAcademicYear] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const loadBatch = async () => {
      if (!batchId) return;

      try {
        setLoading(true);
        setMessage('');

        const result = await supabase
          .from('batches')
          .select('id, name, academic_year')
          .eq('id', batchId)
          .single();

        if (result.error) {
          setMessage(`Failed to load batch: ${result.error.message}`);
          return;
        }

        const batch = result.data as any;

        setName(String(batch?.name ?? ''));
        setAcademicYear(String(batch?.academic_year ?? ''));
      } catch (err) {
        console.log(err);
        setMessage('Unexpected error while loading batch.');
      } finally {
        setLoading(false);
      }
    };

    loadBatch();
  }, [batchId]);

  const handleSave = async () => {
    const cleanName = String(name ?? '').trim();
    const cleanAcademicYear = String(academicYear ?? '').trim();

    if (!cleanName) {
      setMessage('Please enter batch name.');
      return;
    }

    try {
      setSaving(true);
      setMessage('');

      const result = await supabase
        .from('batches')
        .update({
          name: cleanName,
          academic_year: cleanAcademicYear || null,
        })
        .eq('id', batchId);

      if (result.error) {
        setMessage(`Failed to update batch: ${result.error.message}`);
        return;
      }

      setMessage('Batch updated successfully.');

      setTimeout(() => {
        router.push('/dashboard/admin/batches');
      }, 700);
    } catch (err) {
      console.log(err);
      setMessage('Unexpected error while updating batch.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-xl font-semibold">Edit Batch</h1>
        <Link href="/dashboard/admin/batches" className="text-blue-600 hover:underline text-sm">
          Back to Batches
        </Link>
      </div>

      {message && (
        <div className="rounded bg-blue-50 border border-blue-200 px-3 py-2 text-sm text-blue-800">
          {message}
        </div>
      )}

      {loading ? (
        <div className="text-sm text-gray-500">Loading batch...</div>
      ) : (
        <div className="border rounded p-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col">
              <label className="text-sm font-medium mb-1">Batch name</label>
              <input
                type="text"
                className="border rounded px-2 py-1 text-sm"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="flex flex-col">
              <label className="text-sm font-medium mb-1">Academic year</label>
              <input
                type="text"
                className="border rounded px-2 py-1 text-sm"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
              />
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
