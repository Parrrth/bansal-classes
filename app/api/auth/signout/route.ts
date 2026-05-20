// app/api/auth/signout/route.ts
// Server-side signout — clears the sb-* session cookies properly on Vercel.
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  await supabase.auth.signOut()

  // After server-side signout, redirect to the correct login page.
  // Caller passes ?type=student or ?type=admin in the query string.
  // NOTE: never redirect to /login/student — it is a permanentRedirect()
  // shell that points to /portal?tab=student, which would cause a 308 chain.
  const { searchParams } = new URL(req.url)
  const type = searchParams.get('type')
  const dest = type === 'admin' ? '/portal?tab=admin' : '/portal?tab=student'

  return NextResponse.redirect(new URL(dest, req.url))
}
