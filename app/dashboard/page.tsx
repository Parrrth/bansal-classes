// src/app/dashboard/page.tsx
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

const supabase = createClient()

type AppUser = {
  id: string;
  email: string;
  full_name: string;
  role: 'ADMIN' | 'FACULTY' | 'STUDENT';
};

export default function DashboardIndexPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        // Get current auth user
        const { data, error: authError } = await supabase.auth.getUser();

        if (authError || !data.user) {
          router.replace('/login');
          return;
        }

        const email = (data.user.email ?? '').toLowerCase();

        const { data: users, error: userError } = await supabase
          .from('users')
          .select('*')
          .eq('email', email);

        if (userError) {
          setError(userError.message);
          return;
        }

        if (!users || users.length === 0) {
          setError('No app user record found.');
          return;
        }

        const user = users[0] as AppUser;

        if (user.role === 'ADMIN' || user.role === 'FACULTY') {
          router.replace('/dashboard/admin');
        } else {
          router.replace('/dashboard/student');
        }
      } catch (err: any) {
        setError(err.message ?? 'Unknown error');
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [router]);

  if (loading) {
    return (
      <main className="min-h-screen bg-black text-white flex items-center justify-center">
        <p>Checking your session...</p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-screen bg-black text-white flex items-center justify-center">
        <p className="text-red-400">{error}</p>
      </main>
    );
  }

  return null;
}
