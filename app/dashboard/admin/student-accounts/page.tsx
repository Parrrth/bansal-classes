// src/app/dashboard/admin/student-accounts/page.tsx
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
  name: string | null;
  academic_year: string | null;
};

type Student = {
  id: string;
  name: string | null;
  student_code: string | null;
  class_level: string | null;
  stream: string | null;
  batch_id: string | null;
  auth_user_id: string | null;
  login_email: string | null;
  is_login_enabled: boolean | null;
  must_change_password: boolean | null;
  account_status: string | null;
};

export default function AdminStudentAccountsPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [savingStudentId, setSavingStudentId] = useState('');
  const [resettingStudentId, setResettingStudentId] = useState('');
  const [creatingStudentId, setCreatingStudentId] = useState('');

  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  const [formMap, setFormMap] = useState<
    Record<
      string,
      {
        auth_user_id: string;
        login_email: string;
        is_login_enabled: boolean;
        must_change_password: boolean;
        account_status: string;
      }
    >
  >({});

  const [tempPasswordMap, setTempPasswordMap] = useState<Record<string, string>>(
    {}
  );

  const batchMap = useMemo(() => {
    const map: Record<string, Batch> = {};
    batches.forEach((batch) => {
      map[batch.id] = batch;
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

      setBatches((batchResult.data || []) as Batch[]);

      const studentResult = await supabase
        .from('students')
        .select(
          'id, name, student_code, class_level, stream, batch_id, auth_user_id, login_email, is_login_enabled, must_change_password, account_status'
        )
        .order('name', { ascending: true });

      if (studentResult.error) {
        setMessage(`Failed to load students: ${studentResult.error.message}`);
        setStudents([]);
        return;
      }

      const studentRows = (studentResult.data || []) as Student[];
      setStudents(studentRows);

      const nextMap: Record<
        string,
        {
          auth_user_id: string;
          login_email: string;
          is_login_enabled: boolean;
          must_change_password: boolean;
          account_status: string;
        }
      > = {};

      studentRows.forEach((student) => {
        nextMap[student.id] = {
          auth_user_id: String(student.auth_user_id ?? ''),
          login_email: String(student.login_email ?? ''),
          is_login_enabled: Boolean(student.is_login_enabled ?? true),
          must_change_password: Boolean(student.must_change_password ?? true),
          account_status: String(student.account_status ?? 'ACTIVE'),
        };
      });

      setFormMap(nextMap);
      setTempPasswordMap({});
    } catch (err) {
      console.log(err);
      setMessage('Unexpected error while loading student accounts page.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const getBatchLabel = (id: string | null) => {
    if (!id || !batchMap[id]) return '-';
    const batch = batchMap[id];
    return `${batch.name || 'Unnamed Batch'}${
      batch.academic_year ? ` (${batch.academic_year})` : ''
    }`;
  };

  const filteredStudents = useMemo(() => {
    const search = String(searchTerm ?? '').trim().toLowerCase();
    const statusFilter = String(filterStatus ?? '').trim().toUpperCase();

    return students.filter((student) => {
      const linked = !!String(student.auth_user_id ?? '').trim();

      const matchesStatus =
        !statusFilter ||
        (statusFilter === 'LINKED' && linked) ||
        (statusFilter === 'UNLINKED' && !linked) ||
        (statusFilter === 'ACTIVE' &&
          String(student.account_status ?? '').toUpperCase() === 'ACTIVE') ||
        (statusFilter === 'SUSPENDED' &&
          String(student.account_status ?? '').toUpperCase() === 'SUSPENDED');

      const combinedText = [
        student.name,
        student.student_code,
        student.class_level,
        student.stream,
        getBatchLabel(student.batch_id),
        student.auth_user_id,
        student.login_email,
        student.account_status,
      ]
        .map((value) => String(value ?? '').toLowerCase())
        .join(' ');

      const matchesSearch = !search || combinedText.includes(search);

      return matchesStatus && matchesSearch;
    });
  }, [students, searchTerm, filterStatus, batchMap]);

  const updateFormValue = (studentId: string, field: string, value: any) => {
    setFormMap((prev) => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        [field]: value,
      },
    }));
  };

  const handleSaveStudentAccount = async (student: Student) => {
    const row = formMap[student.id];

    try {
      setSavingStudentId(student.id);
      setMessage('');

      const updateResult = await supabase
        .from('students')
        .update({
          auth_user_id: String(row?.auth_user_id ?? '').trim() || null,
          login_email: String(row?.login_email ?? '').trim().toLowerCase() || null,
          is_login_enabled: Boolean(row?.is_login_enabled),
          must_change_password: Boolean(row?.must_change_password),
          account_status:
            String(row?.account_status ?? 'ACTIVE').trim().toUpperCase() || 'ACTIVE',
        })
        .eq('id', student.id);

      if (updateResult.error) {
        setMessage(`Failed to save student account: ${updateResult.error.message}`);
        return;
      }

      await loadData();
      setMessage(`Student account updated for ${student.name || 'student'}.`);
    } catch (err) {
      console.log(err);
      setMessage('Unexpected error while saving student account.');
    } finally {
      setSavingStudentId('');
    }
  };

  const handleClearLink = async (student: Student) => {
    const confirmed = window.confirm(
      `Remove linked auth account from "${student.name || 'student'}"?`
    );

    if (!confirmed) return;

    try {
      setSavingStudentId(student.id);
      setMessage('');

      const updateResult = await supabase
        .from('students')
        .update({
          auth_user_id: null,
        })
        .eq('id', student.id);

      if (updateResult.error) {
        setMessage(`Failed to clear auth link: ${updateResult.error.message}`);
        return;
      }

      await loadData();
      setMessage(`Student auth link removed for ${student.name || 'student'}.`);
    } catch (err) {
      console.log(err);
      setMessage('Unexpected error while clearing auth link.');
    } finally {
      setSavingStudentId('');
    }
  };

    const handleResetPassword = async (student: Student) => {
        const authUserId = String(formMap[student.id]?.auth_user_id ?? '').trim();
        const newPassword = String(tempPasswordMap[student.id] ?? '').trim();

        if (!authUserId) {
            setMessage('Auth user id is required before resetting password.');
            return;
        }

        if (!newPassword) {
            setMessage('Please enter a temporary password first.');
            return;
        }

        if (newPassword.length < 6) {
            setMessage('Temporary password must be at least 6 characters.');
            return;
        }

        try {
            setResettingStudentId(student.id);
            setMessage('');

            const sessionResult = await supabase.auth.getSession();
            const accessToken = sessionResult.data.session?.access_token;

            if (!accessToken) {
                setMessage('Admin session not found. Please log in again.');
                return;
            }

            const response = await fetch('/api/admin/reset-student-password', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${accessToken}`,
                },
                body: JSON.stringify({
                    studentId: student.id,
                    authUserId,
                    newPassword,
                }),
            });

            const result = await response.json();

            if (!response.ok) {
                setMessage(result?.error || 'Failed to reset password.');
                return;
            }

            setTempPasswordMap((prev) => ({
                ...prev,
                [student.id]: '',
            }));

            await loadData();
            setMessage(`Temporary password reset for ${student.name || 'student'}.`);
        } catch (error) {
            console.log(error);
            setMessage('Unexpected error while resetting password.');
        } finally {
            setResettingStudentId('');
        }
    };

    const handleCreateAuthUser = async (student: Student) => {
        const row = formMap[student.id];
        const email = String(row?.login_email ?? '').trim().toLowerCase();
        const password = String(tempPasswordMap[student.id] ?? '').trim();

        if (!email) {
            setMessage('Please enter a login email before creating auth user.');
            return;
        }

        if (!password) {
            setMessage('Please enter a temporary password.');
            return;
        }

        if (password.length < 6) {
            setMessage('Temporary password must be at least 6 characters.');
            return;
        }

        try {
            setCreatingStudentId(student.id);
            setMessage('');

            const sessionResult = await supabase.auth.getSession();
            const accessToken = sessionResult.data.session?.access_token;

            if (!accessToken) {
                setMessage('Admin session not found. Please log in again.');
                return;
            }

            const response = await fetch('/api/admin/create-student-auth', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${accessToken}`,
                },
                body: JSON.stringify({
                    studentId: student.id,
                    email,
                    password,
                }),
            });

            const result = await response.json();

            if (!response.ok) {
                setMessage(result?.error || 'Failed to create auth user.');
                return;
            }

            setTempPasswordMap((prev) => ({
                ...prev,
                [student.id]: '',
            }));

            await loadData();
            setMessage(`Auth user created for ${student.name || 'student'}.`);
        } catch (error) {
            console.log(error);
            setMessage('Unexpected error while creating auth user.');
        } finally {
            setCreatingStudentId('');
        }
    };

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h1 className="text-xl font-semibold">Student Accounts</h1>
        <div className="text-sm text-gray-600">
          Total students:{' '}
          <span className="font-medium">{filteredStudents.length}</span>
        </div>
      </div>

      {message && (
        <div className="rounded bg-blue-50 border border-blue-200 px-3 py-2 text-sm text-blue-800">
          {message}
        </div>
      )}

      <div className="border rounded p-4 space-y-3">
        <h2 className="text-lg font-medium">How this works</h2>
        <div className="text-sm text-gray-700 space-y-1">
          <p>1. Optionally create a Supabase auth user from this page.</p>
          <p>2. Link auth user id and login email to each student.</p>
          <p>3. Control whether login is enabled and whether password change is required.</p>
          <p>4. If needed, issue a new temporary password from here.</p>
        </div>
      </div>

      <div className="border rounded p-4 space-y-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <h2 className="text-lg font-medium">Manage student login accounts</h2>
          <button
            type="button"
            onClick={() => {
              setSearchTerm('');
              setFilterStatus('');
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
              placeholder="Search by name, code, class, batch..."
            />
          </div>

          <div className="flex flex-col">
            <label className="text-sm font-medium mb-1">Filter status</label>
            <select
              className="border rounded px-2 py-1 text-sm"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
            >
              <option value="">All students</option>
              <option value="LINKED">Linked</option>
              <option value="UNLINKED">Unlinked</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="text-sm text-gray-500">Loading student accounts...</div>
        ) : filteredStudents.length === 0 ? (
          <div className="text-sm text-gray-500">No students found.</div>
        ) : (
          <div className="overflow-auto">
            <table className="min-w-full border text-sm">
              <thead className="bg-gray-100">
                <tr>
                  <th className="border px-2 py-1 text-left">#</th>
                  <th className="border px-2 py-1 text-left">Name</th>
                  <th className="border px-2 py-1 text-left">Code</th>
                  <th className="border px-2 py-1 text-left">Batch</th>
                  <th className="border px-2 py-1 text-left">Auth Link</th>
                  <th className="border px-2 py-1 text-left">Login Email</th>
                  <th className="border px-2 py-1 text-left">Login Enabled</th>
                  <th className="border px-2 py-1 text-left">Must Change Password</th>
                  <th className="border px-2 py-1 text-left">Account Status</th>
                  <th className="border px-2 py-1 text-left">Temp Password / Actions</th>
                  <th className="border px-2 py-1 text-left">Save</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((student, index) => {
                  const linked = !!String(student.auth_user_id ?? '').trim();
                  const row = formMap[student.id];

                  return (
                    <tr key={student.id}>
                      <td className="border px-2 py-1 align-top">{index + 1}</td>
                      <td className="border px-2 py-1 align-top">
                        <div className="font-medium">{student.name || '-'}</div>
                        <div className="text-xs text-gray-500">
                          {student.class_level || '-'} / {student.stream || '-'}
                        </div>
                      </td>
                      <td className="border px-2 py-1 align-top">
                        {student.student_code || '-'}
                      </td>
                      <td className="border px-2 py-1 align-top">
                        {getBatchLabel(student.batch_id)}
                      </td>
                      <td className="border px-2 py-1 align-top">
                        <div className="space-y-2">
                          <div>
                            {linked ? (
                              <span className="text-green-700 font-medium">Linked</span>
                            ) : (
                              <span className="text-red-700 font-medium">Unlinked</span>
                            )}
                          </div>
                          <input
                            type="text"
                            className="border rounded px-2 py-1 text-xs w-[280px] max-w-full"
                            value={row?.auth_user_id || ''}
                            onChange={(e) =>
                              updateFormValue(student.id, 'auth_user_id', e.target.value)
                            }
                            placeholder="Paste Supabase Auth user id (if already created)"
                          />
                          {linked && (
                            <button
                              type="button"
                              onClick={() => handleClearLink(student)}
                              disabled={savingStudentId === student.id}
                              className="text-red-600 hover:underline text-xs disabled:opacity-60"
                            >
                              Remove link
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="border px-2 py-1 align-top">
                        <input
                          type="email"
                          className="border rounded px-2 py-1 text-xs w-[240px] max-w-full"
                          value={row?.login_email || ''}
                          onChange={(e) =>
                            updateFormValue(student.id, 'login_email', e.target.value)
                          }
                          placeholder="student login email"
                        />
                      </td>
                      <td className="border px-2 py-1 align-top">
                        <label className="inline-flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={Boolean(row?.is_login_enabled)}
                            onChange={(e) =>
                              updateFormValue(student.id, 'is_login_enabled', e.target.checked)
                            }
                          />
                          <span>{row?.is_login_enabled ? 'Enabled' : 'Disabled'}</span>
                        </label>
                      </td>
                      <td className="border px-2 py-1 align-top">
                        <label className="inline-flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={Boolean(row?.must_change_password)}
                            onChange={(e) =>
                              updateFormValue(
                                student.id,
                                'must_change_password',
                                e.target.checked
                              )
                            }
                          />
                          <span>{row?.must_change_password ? 'Yes' : 'No'}</span>
                        </label>
                      </td>
                      <td className="border px-2 py-1 align-top">
                        <select
                          className="border rounded px-2 py-1 text-xs"
                          value={row?.account_status || 'ACTIVE'}
                          onChange={(e) =>
                            updateFormValue(student.id, 'account_status', e.target.value)
                          }
                        >
                          <option value="ACTIVE">ACTIVE</option>
                          <option value="SUSPENDED">SUSPENDED</option>
                          <option value="LEFT">LEFT</option>
                        </select>
                      </td>
                      <td className="border px-2 py-1 align-top">
                        <div className="space-y-2">
                          <input
                            type="text"
                            className="border rounded px-2 py-1 text-xs w-[180px] max-w-full"
                            value={tempPasswordMap[student.id] || ''}
                            onChange={(e) =>
                              setTempPasswordMap((prev) => ({
                                ...prev,
                                [student.id]: e.target.value,
                              }))
                            }
                            placeholder="Temp password"
                          />
                          {!linked ? (
                            <button
                              type="button"
                              onClick={() => handleCreateAuthUser(student)}
                              disabled={creatingStudentId === student.id}
                              className="text-orange-600 hover:underline disabled:opacity-60 text-xs"
                            >
                              {creatingStudentId === student.id
                                ? 'Creating...'
                                : 'Create Auth User'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleResetPassword(student)}
                              disabled={resettingStudentId === student.id}
                              className="text-blue-600 hover:underline disabled:opacity-60 text-xs"
                            >
                              {resettingStudentId === student.id
                                ? 'Resetting...'
                                : 'Reset Password'}
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="border px-2 py-1 align-top">
                        <button
                          type="button"
                          onClick={() => handleSaveStudentAccount(student)}
                          disabled={savingStudentId === student.id}
                          className="text-blue-600 hover:underline disabled:opacity-60"
                        >
                          {savingStudentId === student.id ? 'Saving...' : 'Save'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="border rounded p-4 space-y-2">
        <h2 className="text-lg font-medium">What this prepares</h2>
        <div className="text-sm text-gray-700">
          This acts as the admin-side control panel for creating student login accounts,
          linking them, resetting passwords, and managing access in a way institutes
          expect from a serious product.
        </div>
      </div>
    </div>
  );
}
