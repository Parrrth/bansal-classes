// src/app/page.tsx
'use client';

import Link from 'next/link';

export default function Home() {
  
  return (
    <main className="min-h-screen bg-black text-white flex flex-col items-center justify-center">
      <h1 className="text-3xl font-bold mb-4">Bansal Classes</h1>
      <p className="mb-6">Internal management system prototype (development build).</p>

      <Link
        href="/login"
        className="rounded-md bg-teal-500 hover:bg-teal-400 text-black font-semibold px-4 py-2"
      >
        Go to Login
      </Link>
    </main>
  );
}
