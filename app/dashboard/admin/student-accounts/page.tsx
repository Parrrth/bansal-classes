// app/dashboard/admin/student-accounts/page.tsx
// Student logins: create one, resend unused login details, and open or suspend access.
// Passwords are never shown or typed here. Students get them by email and reset their own.
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { isPlaceholderEmail, statusChange } from '@/lib/studentStatus'
import { createClient } from '@/lib/supabase/client';

// createClient() reads env vars internally — no manual args needed
const supabase = createClient();

type Batch = { id: string; name: string | null; academic_year: string | null };

type Student = {
  id: string;
  name: string | null;
  student_code: string | null;
  class_level: number | null;   // integer in DB
  stream: string | null;
  batch_id: string | null;
  auth_user_id: string | null;
  login_email: string | null;
  is_login_enabled: boolean | null;
  must_change_password: boolean | null;
  account_status: string | null;
};

type Draft = { login_email: string; is_login_enabled: boolean; account_status: string };

const FIELD = 'rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500';

/** none: no login yet · noemail: signs in with an invented address · waiting: temporary password not replaced yet · ready: chose their own */
const loginState = (s: Student) => !s.auth_user_id ? 'none'
  : isPlaceholderEmail(s.login_email) ? 'noemail'
  : s.must_change_password ? 'waiting' : 'ready';

export default function AdminStudentAccountsPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [batches, setBatches] = useState<Record<string, Batch>>({});
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  const loadData = useCallback(async () => {
    const [batchResult, studentResult] = await Promise.all([
      supabase.from('batches').select('id, name, academic_year'),
      supabase.from('students')
        .select('id, name, student_code, class_level, stream, batch_id, auth_user_id, login_email, is_login_enabled, must_change_password, account_status')
        .order('name', { ascending: true }),
    ]);
    setLoading(false);
    const error = batchResult.error ?? studentResult.error;
    if (error) { setMessage({ text: `Could not load student accounts: ${error.message}`, ok: false }); return; }

    const rows = (studentResult.data ?? []) as Student[];
    setBatches(Object.fromEntries(((batchResult.data ?? []) as Batch[]).map(b => [b.id, b])));
    setStudents(rows);
    setDrafts(Object.fromEntries(rows.map(s => [s.id, {
      login_email: isPlaceholderEmail(s.login_email) ? '' : s.login_email ?? '',
      is_login_enabled: s.is_login_enabled ?? true,
      account_status: s.account_status ?? 'ACTIVE',
    }])));
  }, []);

  useEffect(() => {
    // Links from the Students pages open this page with ?search=
    setSearchTerm(new URLSearchParams(window.location.search).get('search') ?? '');
    loadData();
  }, [loadData]);

  const batchLabel = useCallback((id: string | null) => {
    const batch = id ? batches[id] : null;
    if (!batch) return '-';
    return `${batch.name || 'Unnamed Batch'}${batch.academic_year ? ` (${batch.academic_year})` : ''}`;
  }, [batches]);

  const filtered = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();
    return students.filter(s => {
      const matchesStatus = !filterStatus || filterStatus === loginState(s) || filterStatus === (s.account_status ?? '').toUpperCase();
      const text = [s.name, s.student_code, s.class_level, s.stream, batchLabel(s.batch_id), s.login_email]
        .map(v => String(v ?? '').toLowerCase()).join(' ');
      return matchesStatus && (!search || text.includes(search));
    });
  }, [students, searchTerm, filterStatus, batchLabel]);

  function edit(id: string, change: Partial<Draft>) {
    setDrafts(prev => ({ ...prev, [id]: { ...prev[id], ...change } }));
  }

  async function saveAccess(student: Student) {
    const draft = drafts[student.id];
    setBusyId(student.id);
    setMessage(null);
    const { error } = await supabase
      .from('students')
      .update({ is_login_enabled: draft.is_login_enabled, ...statusChange(student.account_status, draft.account_status) })
      .eq('id', student.id);
    if (!error) await loadData();
    setMessage(error
      ? { text: `Could not save: ${error.message}`, ok: false }
      : { text: `Saved ${student.name || 'student'}.`, ok: true });
    setBusyId('');
  }

  async function sendLogin(student: Student) {
    const email = drafts[student.id].login_email.trim();
    if (!email) { setMessage({ text: "Enter the student's email address first.", ok: false }); return; }
    setBusyId(student.id);
    setMessage(null);
    try {
      const res = await fetch('/api/admin/send-student-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId: student.id, email }),
      });
      const result = await res.json();
      await loadData();
      setMessage({ text: res.ok ? result.message : result.error || 'Could not send the login details.', ok: res.ok });
    } catch {
      setMessage({ text: 'Could not send the login details. Please try again.', ok: false });
    } finally {
      setBusyId('');
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Student Accounts</h1>
        <p className="mt-1 text-sm text-gray-600">
          Students get a temporary password by email and choose their own when they first sign in.
          If they forget it, they use &quot;Forgot password&quot; on the login page.
        </p>
      </div>

      {message && (
        <div role={message.ok ? 'status' : 'alert'} className={`sticky top-2 z-20 rounded-lg border px-4 py-3 text-sm ${
          message.ok ? 'border-green-200 bg-green-50 text-green-800' : 'border-red-200 bg-red-50 text-red-800'}`}>
          {message.text}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <input type="search" aria-label="Search students" value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
          placeholder="Search by name, code, batch or email" className={`${FIELD} w-full sm:w-80`} />
        <select aria-label="Filter students" value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className={FIELD}>
          <option value="">All students</option>
          <option value="none">No login yet</option>
          <option value="noemail">Needs a real email</option>
          <option value="waiting">Waiting for first sign-in</option>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
          <option value="PENDING">Pending approval</option>
        </select>
        <span className="text-sm text-gray-600">{filtered.length} students</span>
      </div>

      {loading ? (
        <p className="text-sm text-gray-600">Loading student accounts…</p>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-gray-600">No students found.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 text-left text-gray-600">
              <tr>
                {['Student', 'Batch', 'Login', 'Access'].map(h => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map(student => {
                const draft = drafts[student.id];
                const state = loginState(student);
                const busy = busyId === student.id;
                const name = student.name || 'student';
                const changed = draft.is_login_enabled !== (student.is_login_enabled ?? true)
                  || draft.account_status !== (student.account_status ?? 'ACTIVE');
                return (
                  <tr key={student.id} className="align-top">
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-900">{student.name || '-'}</p>
                      <p className="text-gray-600">{student.student_code || 'No code'}</p>
                    </td>
                    <td className="px-4 py-3 text-gray-700">{batchLabel(student.batch_id)}</td>
                    <td className="px-4 py-3">
                      {state === 'ready' ? (
                        <>
                          <p className="text-gray-900 break-all">{student.login_email || '-'}</p>
                          <p className="text-green-700">Password set by student</p>
                        </>
                      ) : (
                        <div className="space-y-2">
                          <input type="email" aria-label={`Login email for ${name}`} value={draft.login_email}
                            onChange={e => edit(student.id, { login_email: e.target.value })}
                            placeholder="student@example.com" className={`${FIELD} w-64`} />
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <button type="button" onClick={() => sendLogin(student)} disabled={busy}
                              className="font-medium text-blue-700 hover:underline disabled:opacity-60">
                              {busy ? 'Please wait…' : state === 'none' ? 'Create login and email it' : 'Send new login details'}
                            </button>
                            {state === 'noemail' && <span className="text-amber-800">Signs in with {student.login_email}. Add a real email</span>}
                            {state === 'waiting' && <span className="text-amber-800">Waiting for first sign-in</span>}
                          </div>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-3">
                        <select aria-label={`Account status for ${name}`} value={draft.account_status}
                          onChange={e => edit(student.id, { account_status: e.target.value })} className={FIELD}>
                          <option value="ACTIVE">Active</option>
                          <option value="SUSPENDED">Suspended</option>
                          <option value="LEFT">Left</option>
                          {draft.account_status === 'PENDING' && <option value="PENDING">Pending approval</option>}
                        </select>
                        <label className="inline-flex items-center gap-2 text-gray-700">
                          <input type="checkbox" checked={draft.is_login_enabled}
                            onChange={e => edit(student.id, { is_login_enabled: e.target.checked })} />
                          Can sign in
                        </label>
                        <button type="button" onClick={() => saveAccess(student)} disabled={busy || !changed}
                          className="rounded-lg bg-blue-700 px-4 py-2 font-medium text-white hover:bg-blue-800 disabled:bg-gray-100 disabled:text-gray-500">
                          Save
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
  );
}
