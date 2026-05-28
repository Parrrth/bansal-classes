// app/api/auth/signout/route.ts
// Returns JSON { ok: true } after signing out.
// The client handles navigation — avoids fetch following server-side redirects
// which breaks on Vercel edge deployments.
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    await supabase.auth.signOut()
  } catch (_) {
    // Even if signOut throws, clear cookies client-side via the response
  }
  return NextResponse.json({ ok: true })
}
