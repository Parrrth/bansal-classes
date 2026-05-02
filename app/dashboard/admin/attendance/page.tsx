// src/app/dashboard/admin/attendance/page.tsx
// @ts-nocheck

'use client';

import { useEffect, useMemo, useState } from 'react';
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
  batch_id: string | null;
};

type AttendanceStatus = 'PRESENT' | 'ABSENT';

export default function AttendancePage() {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [selectedDate, setSelectedDate] = useState(() => {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  });
  const [lectureSlot, setLectureSlot] = useState('Evening');
  const [statusMap, setStatusMap] = useState<Record<string, AttendanceStatus>>({});
  const [message, setMessage] = useState('');
  const [loadingBatches, setLoadingBatches] = useState(false);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const loadBatches = async () => {
      try {
        setLoadingBatches(true);

        const result = await supabase
          .from('batches')
          .select('id, name, academic_year')
          .order('name', { ascending: true });

        if (result.error) {
          setMessage(`Failed to load batches: ${result.error.message}`);
          return;
        }

        const batchData = (result.data || []) as Batch[];
        setBatches(batchData);

        if (batchData.length > 0) {
          setSelectedBatchId((prev) => prev || batchData[0].id);
        }
      } catch (err) {
        console.log(err);
        setMessage('Unexpected error while loading batches.');
      } finally {
        setLoadingBatches(false);
      }
    };

    loadBatches();
  }, []);

  const batchMap = useMemo(() => {
    const map: Record<string, Batch> = {};
    batches.forEach((b) => {
      map[b.id] = b;
    });
    return map;
  }, [batches]);

  useEffect(() => {
    const loadStudentsAndAttendance = async () => {
      if (!selectedBatchId || !selectedDate) {
        setStudents([]);
        setStatusMap({});
        return;
      }

      try {
        setLoadingStudents(true);
        setMessage('');

        const studentResult = await supabase
          .from('students')
          .select('id, name, school_name, batch_id')
          .eq('batch_id', selectedBatchId)
          .order('name', { ascending: true });

        if (studentResult.error) {
          setMessage(`Failed to load students: ${studentResult.error.message}`);
          setStudents([]);
          setStatusMap({});
          return;
        }

        const studentsData = ((studentResult.data || []) as any[])
          .map((s) => ({
            id: s.id,
            name: s.name || null,
            school_name: s.school_name || null,
            batch_id: s.batch_id ?? null,
          }))
          .filter((s) => s.id)
          .sort((a, b) =>
            String(a.name || a.school_name || '').localeCompare(
              String(b.name || b.school_name || '')
            )
          );

        setStudents(studentsData);

        if (studentsData.length === 0) {
          setStatusMap({});
          return;
        }

        const studentIds = studentsData.map((s) => s.id);

        const attendanceResult = await supabase
          .from('attendance')
          .select('student_id, status')
          .eq('date', selectedDate)
          .eq('lecture_slot', lectureSlot)
          .in('student_id', studentIds);

        if (attendanceResult.error) {
          setMessage(`Failed to load attendance: ${attendanceResult.error.message}`);
          setStatusMap({});
          return;
        }

        const nextStatusMap: Record<string, AttendanceStatus> = {};

        studentsData.forEach((student) => {
          nextStatusMap[student.id] = 'PRESENT';
        });

        ((attendanceResult.data || []) as any[]).forEach((row) => {
          if (row.student_id) {
            nextStatusMap[row.student_id] =
              row.status === 'ABSENT' ? 'ABSENT' : 'PRESENT';
          }
        });

        setStatusMap(nextStatusMap);
      } catch (err) {
        console.log(err);
        setMessage('Unexpected error while loading attendance.');
        setStudents([]);
        setStatusMap({});
      } finally {
        setLoadingStudents(false);
      }
    };

    loadStudentsAndAttendance();
  }, [selectedBatchId, selectedDate, lectureSlot]);

  const handleStatusChange = (studentId: string, status: AttendanceStatus) => {
    setStatusMap((prev) => ({
      ...prev,
      [studentId]: status,
    }));
  };

  const handleMarkAll = (status: AttendanceStatus) => {
    const nextMap: Record<string, AttendanceStatus> = {};
    students.forEach((student) => {
      nextMap[student.id] = status;
    });
    setStatusMap(nextMap);
  };

  const handleSave = async () => {
    if (!selectedBatchId || !selectedDate || students.length === 0) {
      setMessage('Select a batch and date, and ensure students are available.');
      return;
    }

    try {
      setSaving(true);
      setMessage('');

      const sessionResult = await supabase.auth.getSession();
      const accessToken = sessionResult.data.session?.access_token;

      if (!accessToken) {
        setMessage('Admin session not found. Please log in again.');
        return;
      }

      const rows = students.map((student) => ({
        student_id: student.id,
        status: statusMap[student.id] || 'PRESENT',
      }));

      const response = await fetch('/api/admin/save-attendance', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          selectedBatchId,
          selectedDate,
          lectureSlot,
          rows,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setMessage(result?.error || 'Failed to save attendance.');
        return;
      }

      setMessage('Attendance saved successfully.');
    } catch (err) {
      console.log(err);
      setMessage('Unexpected error while saving attendance.');
    } finally {
      setSaving(false);
    }
  };

  const batchLabel = batchMap[selectedBatchId]
    ? `${batchMap[selectedBatchId].name}${
        batchMap[selectedBatchId].academic_year
          ? ` (${batchMap[selectedBatchId].academic_year})`
          : ''
      }`
    : '';

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h1 className="text-xl font-semibold">Attendance</h1>

        {students.length > 0 && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => handleMarkAll('PRESENT')}
              className="border rounded px-3 py-2 text-sm hover:bg-gray-50"
            >
              Mark all present
            </button>
            <button
              type="button"
              onClick={() => handleMarkAll('ABSENT')}
              className="border rounded px-3 py-2 text-sm hover:bg-gray-50"
            >
              Mark all absent
            </button>
          </div>
        )}
      </div>

      {message && (
        <div className="rounded bg-blue-50 border border-blue-200 px-3 py-2 text-sm text-blue-800">
          {message}
        </div>
      )}

      <div className="flex flex-wrap gap-4 items-end">
        <div className="flex flex-col">
          <label className="text-sm font-medium mb-1">Batch</label>
          {loadingBatches ? (
            <div className="text-sm text-gray-500">Loading batches...</div>
          ) : (
            <select
              className="border rounded px-2 py-1 text-sm min-w-[220px]"
              value={selectedBatchId}
              onChange={(e) => setSelectedBatchId(e.target.value)}
            >
              <option value="">Select batch</option>
              {batches.map((batch) => (
                <option key={batch.id} value={batch.id}>
                  {batch.name}
                  {batch.academic_year ? ` (${batch.academic_year})` : ''}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-col">
          <label className="text-sm font-medium mb-1">Date</label>
          <input
            type="date"
            className="border rounded px-2 py-1 text-sm"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          />
        </div>

        <div className="flex flex-col">
          <label className="text-sm font-medium mb-1">Lecture Slot</label>
          <select
            className="border rounded px-2 py-1 text-sm"
            value={lectureSlot}
            onChange={(e) => setLectureSlot(e.target.value)}
          >
            <option value="Morning">Morning</option>
            <option value="Afternoon">Afternoon</option>
            <option value="Evening">Evening</option>
          </select>
        </div>

        <button
          onClick={handleSave}
          disabled={saving || loadingStudents}
          className="bg-blue-600 text-white text-sm px-4 py-2 rounded disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save attendance'}
        </button>
      </div>

      <div className="border-t pt-4">
        {loadingStudents ? (
          <div className="text-sm text-gray-500">Loading students...</div>
        ) : !selectedBatchId ? (
          <div className="text-sm text-gray-500">Select a batch.</div>
        ) : students.length === 0 ? (
          <div className="text-sm text-gray-500">
            No students found in {batchLabel || 'this batch'}.
          </div>
        ) : (
          <table className="min-w-full border text-sm">
            <thead className="bg-gray-100">
              <tr>
                <th className="border px-2 py-1 text-left">#</th>
                <th className="border px-2 py-1 text-left">Student</th>
                <th className="border px-2 py-1 text-center">Status</th>
              </tr>
            </thead>
            <tbody>
              {students.map((student, index) => {
                const status = statusMap[student.id] || 'PRESENT';

                return (
                  <tr key={student.id}>
                    <td className="border px-2 py-1">{index + 1}</td>
                    <td className="border px-2 py-1">
                      {student.name || student.school_name || 'Unnamed Student'}
                    </td>
                    <td className="border px-2 py-1">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleStatusChange(student.id, 'PRESENT')}
                          className={
                            'px-2 py-1 rounded text-xs border ' +
                            (status === 'PRESENT'
                              ? 'bg-green-600 text-white border-green-700'
                              : 'bg-white text-gray-700 border-gray-300')
                          }
                        >
                          Present
                        </button>

                        <button
                          type="button"
                          onClick={() => handleStatusChange(student.id, 'ABSENT')}
                          className={
                            'px-2 py-1 rounded text-xs border ' +
                            (status === 'ABSENT'
                              ? 'bg-red-600 text-white border-red-700'
                              : 'bg-white text-gray-700 border-gray-300')
                          }
                        >
                          Absent
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
