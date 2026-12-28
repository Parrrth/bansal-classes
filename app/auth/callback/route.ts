import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

/** A path only, so the browser stays on the institute's address. Behind a proxy, request.url is localhost. */
function goTo(path: string) {
  return new NextResponse(null, { status: 307, headers: { Location: path } })
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const code = searchParams.get('code')
  const next = searchParams.get('next') ?? '/dashboard'

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    // Only paths on this site: "//other.com" or "/\other.com" would leave it
    if (!error) return goTo(/^\/(?![/\\])/.test(next) ? next : '/dashboard')
  }

  return goTo('/portal?error=auth_callback_failed')
}
