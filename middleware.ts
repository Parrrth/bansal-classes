// middleware.ts  (root of project)
import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Refresh session — DO NOT remove this
  const { data: { user } } = await supabase.auth.getUser()

  const { pathname } = request.nextUrl

  // ── Public login routes — always allow when not logged in ──
  // /login        = admin login
  // /login/student = student login
  const isAdminLoginPage   = pathname === '/login'
  const isStudentLoginPage = pathname === '/login/student'
  const isLoginPage        = isAdminLoginPage || isStudentLoginPage

  if (isLoginPage) {
    if (user) {
      // Already logged in — figure out where to send them
      // Check admin table first (fast path for admin)
      const { data: adminRow } = await supabase
        .from('admins')
        .select('id')
        .eq('auth_user_id', user.id)
        .maybeSingle()

      if (adminRow) {
        return NextResponse.redirect(new URL('/dashboard/admin', request.url))
      }

      // Check students table
      const { data: studentRow } = await supabase
        .from('students')
        .select('id')
        .eq('auth_user_id', user.id)
        .maybeSingle()

      if (studentRow) {
        return NextResponse.redirect(new URL('/dashboard/student', request.url))
      }
    }
    return supabaseResponse
  }

  // ── Root page — always allow (it does its own redirect) ──
  if (pathname === '/') {
    return supabaseResponse
  }

  // ── Protected: must be authenticated ──
  if (!user) {
    const isStudentRoute = pathname.startsWith('/dashboard/student')
    const redirectTo = isStudentRoute ? '/login/student' : '/login'
    return NextResponse.redirect(new URL(redirectTo, request.url))
  }

  // ── Role enforcement for admin routes ──
  if (pathname.startsWith('/dashboard/admin')) {
    const { data: adminRow } = await supabase
      .from('admins')
      .select('id')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    if (!adminRow) {
      // Maybe it's a student — send them to their dashboard
      const { data: studentRow } = await supabase
        .from('students')
        .select('id')
        .eq('auth_user_id', user.id)
        .maybeSingle()

      if (studentRow) {
        return NextResponse.redirect(new URL('/dashboard/student', request.url))
      }
      return NextResponse.redirect(new URL('/login', request.url))
    }
  }

  // ── Role enforcement for student routes ──
  if (pathname.startsWith('/dashboard/student')) {
    const { data: studentRow } = await supabase
      .from('students')
      .select('id')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    if (!studentRow) {
      // Maybe it's an admin — send them to their dashboard
      const { data: adminRow } = await supabase
        .from('admins')
        .select('id')
        .eq('auth_user_id', user.id)
        .maybeSingle()

      if (adminRow) {
        return NextResponse.redirect(new URL('/dashboard/admin', request.url))
      }
      return NextResponse.redirect(new URL('/login/student', request.url))
    }
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
