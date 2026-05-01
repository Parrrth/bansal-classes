// src/app/login/page.tsx
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const normalizedEmail = email.trim().toLowerCase();

      // 1) Sign in using Supabase Auth (email + password)
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });

      if (signInError) {
        console.error(signInError);
        setError(signInError.message);
        return;
      }

      // 2) Fetch user row from our own users table to get role
      const { data: userRow, error: userError } = await supabase
        .from('users')
        .select('*')
        .eq('email', normalizedEmail)
        .maybeSingle();

      console.log('User row from users table:', userRow, userError);

      if (userError) {
        console.error(userError);
        setError('Login succeeded, but failed to load user role.');
        return;
      }

      if (!userRow) {
        setError('No app user record found for this email.');
        return;
      }

      // 3) Redirect based on role
      if (userRow.role === 'ADMIN' || userRow.role === 'FACULTY') {
        router.push('/dashboard/admin');
      } else if (userRow.role === 'STUDENT') {
        router.push('/dashboard/student');
      } else {
        setError('Unknown role configured for this user.');
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message ?? 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-black text-white">
      <div className="w-full max-w-md border border-white/10 rounded-lg p-8">
        <h1 className="text-2xl font-bold mb-6 text-center">Bansal Classes Login</h1>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="block text-sm" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              type="email"
              className="w-full rounded-md px-3 py-2 bg-neutral-900 border border-white/10 focus:outline-none focus:ring-2 focus:ring-teal-500"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>

          <div className="space-y-1">
            <label className="block text-sm" htmlFor="password">
              Password
            </label>
            <input
              id="password"
              type="password"
              className="w-full rounded-md px-3 py-2 bg-neutral-900 border border-white/10 focus:outline-none focus:ring-2 focus:ring-teal-500"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>

          {error && (
            <p className="text-sm text-red-400">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 rounded-md bg-teal-500 hover:bg-teal-400 text-black font-semibold py-2 disabled:opacity-60"
          >
            {loading ? 'Logging in...' : 'Log in'}
          </button>
        </form>
      </div>
    </main>
  );
}
