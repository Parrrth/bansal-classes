// src/app/dashboard/layout.tsx
'use client';

import { ReactNode, useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabaseClient';

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    async function verifySession() {
      const { data, error } = await supabase.auth.getSession();

      if (error || !data.session) {
        router.replace('/login');
        return;
      }

      setChecking(false);
    }

    verifySession();
  }, [router, pathname]);

  async function handleLogout() {
    await supabase.auth.signOut();
    router.replace('/login');
  }

  if (checking) {
    return (
      <main className="min-h-screen bg-black text-white flex items-center justify-center">
        <p>Loading...</p>
      </main>
    );
  }

  const isAdmin = pathname.startsWith('/dashboard/admin');

  return (
    <div className="min-h-screen bg-black text-white">
      <header className="flex items-center justify-between px-8 py-4 border-b border-white/10">
        <div className="flex items-center gap-6">
          <span className="text-lg font-semibold">Bansal Classes – Dashboard</span>

          {isAdmin && (
            <nav className="flex items-center gap-4 text-sm">
              <Link href="/dashboard/admin" className="hover:underline">
                Home
              </Link>
              <Link href="/dashboard/admin/batches" className="hover:underline">
               Batches
              </Link>
              <Link href="/dashboard/admin/students" className="hover:underline">
                Students
              </Link>
              <Link href="/dashboard/admin/student-accounts" className="hover:underline">
                Student Accounts
              </Link>
              <Link href="/dashboard/admin/exams" className="hover:underline">
                Exams
              </Link>
              <Link href="/dashboard/admin/attendance" className="hover:underline">
                Attendance
              </Link>
              <Link href="/dashboard/admin/fees" className="hover:underline">
                Fees
              </Link>
              <Link href="/dashboard/admin/resources" className="hover:underline">
                Resources
              </Link>
            </nav>
          )}
        </div>

        <button
          onClick={handleLogout}
          className="text-sm rounded-md border border-white/30 px-3 py-1 hover:bg-white hover:text-black transition"
        >
          Logout
        </button>
      </header>

      <main className="p-8">{children}</main>
    </div>
  );
}
