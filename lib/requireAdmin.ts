// lib/requireAdmin.ts
// Uses the modern @supabase/ssr createServerClient with async cookies()
// Compatible with Next.js 14/15 App Router

import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextRequest } from 'next/server'

export async function requireAdmin(_req?: NextRequest) {
  const cookieStore = await cookies()   // ← await is required in Next.js 15

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          // In a Route Handler we can set cookies directly
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // setAll called from a Server Component — safe to ignore
          }
        },
      },
    }
  )

  // Verify the session
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return { user: null, supabase, error: 'Unauthorized' }
  }

  // Check admin role from public.users
  const { data: profile } = await supabase
    .from('users')
    .select('role')
    .eq('auth_user_id', user.id)
    .single()

  if (!profile || profile.role !== 'admin') {
    return { user: null, supabase, error: 'Forbidden: admin only' }
  }

  return { user, supabase, error: null }
}