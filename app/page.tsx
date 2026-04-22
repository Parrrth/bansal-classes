'use client';

import { supabase } from '@/lib/supabaseClient';

export default function Home() {
  console.log('Supabase client loaded:', supabase);

  return (
    <main className="p-10">
      <h1 className="text-2xl font-bold">Bansal Classes</h1>
      <p className="mt-4">Supabase client test page</p>
    </main>
  );
}
