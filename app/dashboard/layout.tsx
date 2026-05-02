'use client';

import { ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabaseClient';

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  const isAdmin = pathname.startsWith('/dashboard/admin');
  const isStudent = pathname.startsWith('/dashboard/student');

  async function handleLogout() {
    await supabase.auth.signOut();

    if (isStudent) {
      router.replace('/login/student');
      return;
    }

    router.replace('/login');
  }

  return (
    <div className="min-h-screen bg-black text-white">
      <header className="flex items-center justify-between px-8 py-4 border-b border-white/10">
        <div className="flex items-center gap-6 flex-wrap">
          <span className="text-lg font-semibold">Bansal Classes – Dashboard</span>

          {isAdmin && (
            <nav className="flex items-center gap-4 text-sm flex-wrap">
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

          {isStudent && (
            <nav className="flex items-center gap-4 text-sm flex-wrap">
              <Link href="/dashboard/student" className="hover:underline">
                Home
              </Link>
              <Link href="/dashboard/student/fees" className="hover:underline">
                Fees
              </Link>
              <Link href="/dashboard/student/attendance" className="hover:underline">
                Attendance
              </Link>
              <Link href="/dashboard/student/change-password" className="hover:underline">
                Change Password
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
