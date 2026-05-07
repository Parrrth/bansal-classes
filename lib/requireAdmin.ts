// lib/requireAdmin.ts
// Checks public.admins table (not users.role) for admin identity.
// Compatible with Next.js 14/15 App Router.

import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextRequest } from 'next/server'

export async function requireAdmin(_req?: NextRequest) {
  const cookieStore = await cookies()

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // Called from a Server Component — safe to ignore
          }
        },
      },
    }
  )

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return { user: null, supabase, error: 'Unauthorized' }
  }

  // Check admins table — the authoritative admin store
  const { data: adminRow } = await supabase
    .from('admins')
    .select('id')
    .eq('auth_user_id', user.id)
    .maybeSingle()

  if (!adminRow) {
    return { user: null, supabase, error: 'Forbidden: admin only' }
  }

  return { user, supabase, error: null }
}
