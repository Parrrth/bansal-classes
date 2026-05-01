// src/app/dashboard/admin/students/[studentId]/edit/page.tsx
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

type Batch = {
  id: string;
  name: string;
  academic_year: string | null;
};

export default function EditStudentPage() {
  const params = useParams();
  const router = useRouter();
  const studentId = params?.studentId as string;

  const [batches, setBatches] = useState<Batch[]>([]);
  const [name, setName] = useState('');
  const [studentCode, setStudentCode] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [classLevel, setClassLevel] = useState('');
  const [stream, setStream] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [batchId, setBatchId] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const loadPage = async () => {
      if (!studentId) return;

      try {
        setLoading(true);
        setMessage('');

        const batchResult = await supabase
          .from('batches')
          .select('id, name, academic_year')
          .order('name', { ascending: true });

        if (batchResult.error) {
          setMessage(`Failed to load batches: ${batchResult.error.message}`);
          return;
        }

        setBatches((batchResult.data || []) as Batch[]);

        const studentResult = await supabase
          .from('students')
          .select('id, name, student_code, school_name, class_level, stream, parent_phone_whatsapp, batch_id')
          .eq('id', studentId)
          .single();

        if (studentResult.error) {
          setMessage(`Failed to load student: ${studentResult.error.message}`);
          return;
        }

        const student = studentResult.data as any;

        setName(String(student?.name ?? ''));
        setStudentCode(String(student?.student_code ?? ''));
        setSchoolName(String(student?.school_name ?? ''));
        setClassLevel(String(student?.class_level ?? ''));
        setStream(String(student?.stream ?? ''));
        setParentPhone(String(student?.parent_phone_whatsapp ?? ''));
        setBatchId(String(student?.batch_id ?? ''));
      } catch (err) {
        console.log(err);
        setMessage('Unexpected error while loading student.');
      } finally {
        setLoading(false);
      }
    };

    loadPage();
  }, [studentId]);

  const handleSave = async () => {
    const cleanName = String(name ?? '').trim();
    const cleanStudentCode = String(studentCode ?? '').trim();
    const cleanSchoolName = String(schoolName ?? '').trim();
    const cleanClassLevel = String(classLevel ?? '').trim();
    const cleanStream = String(stream ?? '').trim();
    const cleanParentPhone = String(parentPhone ?? '').trim();
    const cleanBatchId = String(batchId ?? '').trim();

    if (!cleanName) {
      setMessage('Please enter student name.');
      return;
    }

    if (!cleanClassLevel) {
      setMessage('Please enter class level.');
      return;
    }

    if (!cleanBatchId) {
      setMessage('Please select a batch.');
      return;
    }

    try {
      setSaving(true);
      setMessage('');

      const updateResult = await supabase
        .from('students')
        .update({
          name: cleanName,
          student_code: cleanStudentCode || null,
          school_name: cleanSchoolName || null,
          class_level: cleanClassLevel,
          stream: cleanStream || null,
          parent_phone_whatsapp: cleanParentPhone || null,
          batch_id: cleanBatchId,
        })
        .eq('id', studentId);

      if (updateResult.error) {
        setMessage(`Failed to update student: ${updateResult.error.message}`);
        return;
      }

      setMessage('Student updated successfully.');

      setTimeout(() => {
        router.push('/dashboard/admin/students');
      }, 700);
    } catch (err) {
      console.log(err);
      setMessage('Unexpected error while updating student.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-xl font-semibold">Edit Student</h1>
        <Link href="/dashboard/admin/students" className="text-blue-600 hover:underline text-sm">
          Back to Students
        </Link>
      </div>

      {message && (
        <div className="rounded bg-blue-50 border border-blue-200 px-3 py-2 text-sm text-blue-800">
          {message}
        </div>
      )}

      {loading ? (
        <div className="text-sm text-gray-500">Loading student...</div>
      ) : (
        <div className="border rounded p-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="flex flex-col">
              <label className="text-sm font-medium mb-1">Student name</label>
              <input
                type="text"
                className="border rounded px-2 py-1 text-sm"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="flex flex-col">
              <label className="text-sm font-medium mb-1">Student code</label>
              <input
                type="text"
                className="border rounded px-2 py-1 text-sm"
                value={studentCode}
                onChange={(e) => setStudentCode(e.target.value)}
              />
            </div>

            <div className="flex flex-col">
              <label className="text-sm font-medium mb-1">School name</label>
              <input
                type="text"
                className="border rounded px-2 py-1 text-sm"
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
              />
            </div>

            <div className="flex flex-col">
              <label className="text-sm font-medium mb-1">Class level</label>
              <input
                type="text"
                className="border rounded px-2 py-1 text-sm"
                value={classLevel}
                onChange={(e) => setClassLevel(e.target.value)}
              />
            </div>

            <div className="flex flex-col">
              <label className="text-sm font-medium mb-1">Stream</label>
              <input
                type="text"
                className="border rounded px-2 py-1 text-sm"
                value={stream}
                onChange={(e) => setStream(e.target.value)}
              />
            </div>

            <div className="flex flex-col">
              <label className="text-sm font-medium mb-1">Parent WhatsApp</label>
              <input
                type="text"
                className="border rounded px-2 py-1 text-sm"
                value={parentPhone}
                onChange={(e) => setParentPhone(e.target.value)}
              />
            </div>

            <div className="flex flex-col">
              <label className="text-sm font-medium mb-1">Batch</label>
              <select
                className="border rounded px-2 py-1 text-sm"
                value={batchId}
                onChange={(e) => setBatchId(e.target.value)}
              >
                <option value="">Select batch</option>
                {batches.map((batch) => (
                  <option key={batch.id} value={batch.id}>
                    {batch.name}{batch.academic_year ? ` (${batch.academic_year})` : ''}
                  </option>
                ))}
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
