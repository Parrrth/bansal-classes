// middleware.ts — project root
// Server-side route guard. Runs before any page renders.
import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const response = NextResponse.next()

  // Build a Supabase client that can read/write auth cookies
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll()              { return request.cookies.getAll() },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            request.cookies.set(name, value)
            response.cookies.set(name, value, options)
          })
        },
      },
    }
  )

  // Refresh session — keeps the cookie alive
  const { data: { user } } = await supabase.auth.getUser()

  const isAdminRoute   = pathname.startsWith('/dashboard/admin')
  const isStudentRoute = pathname.startsWith('/dashboard/student')
  const isDashboard    = pathname.startsWith('/dashboard')

  // ── 1. Unauthenticated user hitting any dashboard route ──
  if (isDashboard && !user) {
    const loginUrl = new URL('/login', request.url)
    return NextResponse.redirect(loginUrl)
  }

  // ── 2. Authenticated user — check role for cross-portal access ──
  if (user && (isAdminRoute || isStudentRoute)) {
    // Check admins table
    const { data: adminRow } = await supabase
      .from('admins')
      .select('id')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    const isAdmin = !!adminRow

    // Admin trying to access student portal → redirect to admin
    if (isAdmin && isStudentRoute) {
      return NextResponse.redirect(new URL('/dashboard/admin', request.url))
    }

    // Non-admin trying to access admin portal → check if student, then redirect
    if (!isAdmin && isAdminRoute) {
      const { data: studentRow } = await supabase
        .from('students')
        .select('id')
        .eq('auth_user_id', user.id)
        .maybeSingle()

      if (studentRow) {
        return NextResponse.redirect(new URL('/dashboard/student', request.url))
      }
      // Neither admin nor student — kick to login
      return NextResponse.redirect(new URL('/login', request.url))
    }
  }

  return response
}

export const config = {
  matcher: [
    // Run on all dashboard routes
    '/dashboard/:path*',
  ],
}
