// src/app/dashboard/admin/page.tsx
import Link from 'next/link';

export default function AdminDashboardPage() {
  return (
    <main>
      <h1 className="text-3xl font-bold mb-4">Admin Dashboard</h1>
      <p className="mb-6">
        Welcome, admin. Use the links below to manage batches, students, and later marks, fees and resources.
      </p>

      <div className="space-y-3 text-sm">
        <div>
          <h2 className="font-semibold">Student Management</h2>
          <ul className="list-disc list-inside">
            <li>
              <Link href="/dashboard/admin/batches" className="text-teal-400 hover:underline">
                Manage batches (classes/groups)
              </Link>
            </li>
            <li>
              <Link href="/dashboard/admin/students" className="text-teal-400 hover:underline">
                View students
              </Link>
            </li>
          </ul>
        </div>

        <p className="text-xs text-white/60">
          (Marks, fees, resources, WhatsApp alerts will be added after batches & students are in place.)
        </p>
      </div>
    </main>
  );
}
