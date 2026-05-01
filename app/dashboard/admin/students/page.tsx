// src/app/dashboard/admin/students/page.tsx
// @ts-nocheck

'use client';

import { useEffect, useMemo, useState } from 'react';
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

type Student = {
  id: string;
  name: string | null;
  school_name: string | null;
  stream: string | null;
  class_level: string | null;
  parent_phone_whatsapp: string | null;
  batch_id: string | null;
  student_code: string | null;
};

export default function AdminStudentsPage() {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [message, setMessage] = useState('');

  const [name, setName] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [stream, setStream] = useState('');
  const [classLevel, setClassLevel] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [batchId, setBatchId] = useState('');
  const [studentCode, setStudentCode] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [deletingStudentId, setDeletingStudentId] = useState('');

  const [searchTerm, setSearchTerm] = useState('');
  const [filterBatchId, setFilterBatchId] = useState('');

  const batchMap = useMemo(() => {
    const map: Record<string, Batch> = {};
    batches.forEach((b) => {
      map[b.id] = b;
    });
    return map;
  }, [batches]);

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

      const batchData = (batchResult.data || []) as Batch[];
      setBatches(batchData);

      if (batchData.length > 0) {
        setBatchId((prev) => prev || batchData[0].id);
      }

      const studentResult = await supabase
        .from('students')
        .select('id, name, school_name, stream, class_level, parent_phone_whatsapp, batch_id, student_code')
        .order('name', { ascending: true });

      if (studentResult.error) {
        setMessage(`Failed to load students: ${studentResult.error.message}`);
        setStudents([]);
        return;
      }

      const studentData = (studentResult.data || []) as Student[];
      setStudents(studentData);
    } catch (err) {
      console.log(err);
      setMessage('Unexpected error while loading students page.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAddStudent = async () => {
    const cleanName = String(name ?? '').trim();
    const cleanSchoolName = String(schoolName ?? '').trim();
    const cleanStream = String(stream ?? '').trim();
    const cleanClassLevel = String(classLevel ?? '').trim();
    const cleanParentPhone = String(parentPhone ?? '').trim();
    const cleanBatchId = String(batchId ?? '').trim();
    const cleanStudentCode = String(studentCode ?? '').trim();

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

      const insertResult = await supabase.from('students').insert([
        {
          name: cleanName,
          school_name: cleanSchoolName || null,
          stream: cleanStream || null,
          class_level: cleanClassLevel,
          parent_phone_whatsapp: cleanParentPhone || null,
          batch_id: cleanBatchId,
          student_code: cleanStudentCode || null,
        },
      ]);

      if (insertResult.error) {
        setMessage(`Failed to add student: ${insertResult.error.message}`);
        return;
      }

      setName('');
      setSchoolName('');
      setStream('');
      setClassLevel('');
      setParentPhone('');
      setStudentCode('');

      await loadData();
      setMessage('Student added successfully.');
    } catch (err) {
      console.log(err);
      setMessage('Unexpected error while adding student.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteStudent = async (student: Student) => {
    const confirmed = window.confirm(
      `Delete student "${student.name || 'Unnamed Student'}"? This may also affect linked marks, attendance, and fees records.`
    );

    if (!confirmed) return;

    try {
      setDeletingStudentId(student.id);
      setMessage('');

      const deleteResult = await supabase
        .from('students')
        .delete()
        .eq('id', student.id);

      if (deleteResult.error) {
        setMessage(`Failed to delete student: ${deleteResult.error.message}`);
        return;
      }

      await loadData();
      setMessage('Student deleted successfully.');
    } catch (err) {
      console.log(err);
      setMessage('Unexpected error while deleting student.');
    } finally {
      setDeletingStudentId('');
    }
  };

  const getBatchLabel = (id: string | null) => {
    if (!id || !batchMap[id]) return '-';
    const batch = batchMap[id];
    return `${batch.name}${batch.academic_year ? ` (${batch.academic_year})` : ''}`;
  };

  const filteredStudents = useMemo(() => {
    const search = String(searchTerm ?? '').trim().toLowerCase();
    const selectedBatchFilter = String(filterBatchId ?? '').trim();

    return students.filter((student) => {
      const matchesBatch = !selectedBatchFilter || student.batch_id === selectedBatchFilter;

      const combinedText = [
        student.name,
        student.student_code,
        student.school_name,
        student.class_level,
        student.stream,
        student.parent_phone_whatsapp,
      ]
        .map((value) => String(value ?? '').toLowerCase())
        .join(' ');

      const matchesSearch = !search || combinedText.includes(search);

      return matchesBatch && matchesSearch;
    });
  }, [students, searchTerm, filterBatchId]);

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h1 className="text-xl font-semibold">Students</h1>
        <div className="text-sm text-gray-600">
          Total students: <span className="font-medium">{filteredStudents.length}</span>
        </div>
      </div>

      {message && (
        <div className="rounded bg-blue-50 border border-blue-200 px-3 py-2 text-sm text-blue-800">
          {message}
        </div>
      )}

      <div className="border rounded p-4 space-y-4">
        <h2 className="text-lg font-medium">Add student</h2>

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
            <label className="text-sm font-medium mb-1">Student code (optional)</label>
            <input
              type="text"
              className="border rounded px-2 py-1 text-sm"
              value={studentCode}
              onChange={(e) => setStudentCode(e.target.value)}
              placeholder="e.g. B10F001"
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
              placeholder="e.g. 10th"
            />
          </div>

          <div className="flex flex-col">
            <label className="text-sm font-medium mb-1">Stream</label>
            <input
              type="text"
              className="border rounded px-2 py-1 text-sm"
              value={stream}
              onChange={(e) => setStream(e.target.value)}
              placeholder="e.g. Foundation / NEET / JEE"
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
          onClick={handleAddStudent}
          disabled={saving}
          className="bg-blue-600 text-white text-sm px-4 py-2 rounded disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Add student'}
        </button>
      </div>

      <div className="border rounded p-4 space-y-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <h2 className="text-lg font-medium">All students</h2>
          <button
            type="button"
            onClick={() => {
              setSearchTerm('');
              setFilterBatchId('');
            }}
            className="text-sm text-gray-600 hover:underline"
          >
            Clear filters
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col">
            <label className="text-sm font-medium mb-1">Search student</label>
            <input
              type="text"
              className="border rounded px-2 py-1 text-sm"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by name, code, school, class, stream..."
            />
          </div>

          <div className="flex flex-col">
            <label className="text-sm font-medium mb-1">Filter by batch</label>
            <select
              className="border rounded px-2 py-1 text-sm"
              value={filterBatchId}
              onChange={(e) => setFilterBatchId(e.target.value)}
            >
              <option value="">All batches</option>
              {batches.map((batch) => (
                <option key={batch.id} value={batch.id}>
                  {batch.name}{batch.academic_year ? ` (${batch.academic_year})` : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="text-sm text-gray-500">Loading students...</div>
        ) : filteredStudents.length === 0 ? (
          <div className="text-sm text-gray-500">No students found for the current search/filter.</div>
        ) : (
          <div className="overflow-auto">
            <table className="min-w-full border text-sm">
              <thead className="bg-gray-100">
                <tr>
                  <th className="border px-2 py-1 text-left">#</th>
                  <th className="border px-2 py-1 text-left">Name</th>
                  <th className="border px-2 py-1 text-left">Student Code</th>
                  <th className="border px-2 py-1 text-left">School</th>
                  <th className="border px-2 py-1 text-left">Class Level</th>
                  <th className="border px-2 py-1 text-left">Stream</th>
                  <th className="border px-2 py-1 text-left">Batch</th>
                  <th className="border px-2 py-1 text-left">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((student, index) => (
                  <tr key={student.id}>
                    <td className="border px-2 py-1">{index + 1}</td>
                    <td className="border px-2 py-1">{student.name || '-'}</td>
                    <td className="border px-2 py-1">{student.student_code || '-'}</td>
                    <td className="border px-2 py-1">{student.school_name || '-'}</td>
                    <td className="border px-2 py-1">{student.class_level || '-'}</td>
                    <td className="border px-2 py-1">{student.stream || '-'}</td>
                    <td className="border px-2 py-1">{getBatchLabel(student.batch_id)}</td>
                    <td className="border px-2 py-1">
                      <div className="flex gap-3 flex-wrap">
                        <Link
                          href={`/dashboard/admin/students/${student.id}/performance`}
                          className="text-blue-600 hover:underline"
                        >
                          Performance
                        </Link>
                        <Link
                          href={`/dashboard/admin/students/${student.id}/edit`}
                          className="text-green-600 hover:underline"
                        >
                          Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDeleteStudent(student)}
                          disabled={deletingStudentId === student.id}
                          className="text-red-600 hover:underline disabled:opacity-60"
                        >
                          {deletingStudentId === student.id ? 'Deleting...' : 'Delete'}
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
