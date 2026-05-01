// src/lib/requireAdmin.ts
// @ts-nocheck

import { createClient } from '@supabase/supabase-js';

export async function requireAdminOrThrow() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL as string,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string
  );

  const authResult = await supabase.auth.getUser();

  if (authResult.error || !authResult.data?.user) {
    throw new Error('You must be logged in.');
  }

  const userId = authResult.data.user.id;

  const roleResult = await supabase
    .from('users')
    .select('role')
    .eq('id', userId)
    .single();

  if (roleResult.error || !roleResult.data) {
    throw new Error('Unable to verify user role.');
  }

  const role = String(roleResult.data.role || '').toUpperCase();

  if (role !== 'ADMIN') {
    throw new Error('Only admin users can access this page.');
  }

  return roleResult.data;
}
