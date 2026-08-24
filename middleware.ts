import { NextResponse, type NextRequest } from 'next/server'
import { createMiddlewareClient } from './lib/supabase/middleware'

export async function middleware(request: NextRequest) {
  const { supabase, supabaseResponse } = createMiddlewareClient(request)

  // This critical step contacts the server to refresh and verify the auth token
  const { data: { user } } = await supabase.auth.getUser()

  const isDashboard = request.nextUrl.pathname.startsWith('/dashboard')
  
  // If they try to access a protected route without a valid token, kick them to login
  if (isDashboard && !user) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  return supabaseResponse()
}

// This tells Next.js which routes the gatekeeper should watch
export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}