// src/app/login/page.tsx
// @ts-nocheck

'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL as string,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string
);

export default function LoginPage() {
  const router = useRouter();

  const [studentCode, setStudentCode] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    const code = String(studentCode || '').trim().toUpperCase();
    const pwd = String(password || '').trim();

    if (!code || !pwd) {
      setMessage('Please enter student code and password.');
      return;
    }

    try {
      setLoading(true);
      setMessage('');

      const studentResult = await supabase
        .from('students')
        .select('id, name, student_code, login_email, is_login_enabled, account_status, must_change_password')
        .eq('student_code', code)
        .maybeSingle();

      if (studentResult.error) {
        setMessage(`Login failed: ${studentResult.error.message}`);
        return;
      }

      const student = studentResult.data;

      if (!student) {
        setMessage('Invalid student code.');
        return;
      }

      if (!student.login_email) {
        setMessage('Login email is not configured for this student. Contact admin.');
        return;
      }

      if (!student.is_login_enabled) {
        setMessage('Login is disabled for this account. Contact admin.');
        return;
      }

      if (String(student.account_status || '').toUpperCase() !== 'ACTIVE') {
        setMessage('This student account is not active. Contact admin.');
        return;
      }

        const signInResult = await supabase.auth.signInWithPassword({
            email: student.login_email,
            password: pwd,
        });

        if (signInResult.error) {
            setMessage(`Sign in failed for ${student.login_email}: ${signInResult.error.message}`);
            return;
        }

      if (student.must_change_password) {
        router.push('/dashboard/student/change-password');
        return;
      }

      router.push('/dashboard/student');
    } catch (err) {
      console.log(err);
      setMessage('Unexpected login error.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md bg-white border rounded-lg shadow-sm p-6 space-y-5">
        <div className="space-y-1 text-center">
          <h1 className="text-2xl font-semibold">Student Login</h1>
          <p className="text-sm text-gray-600">
            Sign in using your student code and password
          </p>
        </div>

        {message && (
          <div className="rounded bg-blue-50 border border-blue-200 px-3 py-2 text-sm text-blue-800">
            {message}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div className="flex flex-col">
            <label className="text-sm font-medium mb-1">Student Code</label>
            <input
              type="text"
              className="border rounded px-3 py-2"
              value={studentCode}
              onChange={(e) => setStudentCode(e.target.value)}
              placeholder="Enter your student code"
            />
          </div>

          <div className="flex flex-col">
            <label className="text-sm font-medium mb-1">Password</label>
            <input
              type="password"
              className="border rounded px-3 py-2"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-black text-white rounded px-4 py-2 hover:opacity-90 disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Login'}
          </button>
        </form>
      </div>
    </div>
  );
}
