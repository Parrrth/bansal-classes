// app/api/auth/signout/route.ts
// Server-side signout — clears the sb-* session cookies properly on Vercel.
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  await supabase.auth.signOut()

  // After server-side signout, redirect to the correct login page.
  // Caller passes ?type=student or ?type=admin in the query string.
  const { searchParams } = new URL(req.url)
  const type = searchParams.get('type') === 'admin' ? '/login' : '/login/student'

  return NextResponse.redirect(new URL(type, req.url))
}
