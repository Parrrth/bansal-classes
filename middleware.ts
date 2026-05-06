// middleware.ts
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

  const isAdminLoginPage   = pathname === '/login'
  const isStudentLoginPage = pathname === '/login/student'

  // ── Root — always allow ──
  if (pathname === '/') return supabaseResponse

  // ── Login pages ──
  if (isAdminLoginPage || isStudentLoginPage) {
    // If NOT logged in → always allow through (show the login form)
    if (!user) return supabaseResponse

    // If logged in → only redirect away if they're on THEIR OWN login page
    // i.e. an admin on /login gets sent to admin dashboard
    //      a student on /login/student gets sent to student dashboard
    // But an admin visiting /login/student (to test) → leave alone
    // And a student visiting /login (admin page) → leave alone

    if (isAdminLoginPage) {
      // Check if this logged-in user is an admin
      const { data: adminRow } = await supabase
        .from('admins')
        .select('id')
        .eq('auth_user_id', user.id)
        .maybeSingle()
      if (adminRow) {
        return NextResponse.redirect(new URL('/dashboard/admin', request.url))
      }
      // Not an admin visiting admin login → let them see it
      // (they'll get an error when they try to submit)
    }

    if (isStudentLoginPage) {
      // Check if this logged-in user is a student
      const { data: studentRow } = await supabase
        .from('students')
        .select('id')
        .eq('auth_user_id', user.id)
        .maybeSingle()
      if (studentRow) {
        return NextResponse.redirect(new URL('/dashboard/student', request.url))
      }
      // Not a student visiting student login → let them through
      // (admin testing student login, etc.)
    }

    return supabaseResponse
  }

  // ── Protected routes — must be authenticated ──
  if (!user) {
    const redirectTo = pathname.startsWith('/dashboard/student')
      ? '/login/student'
      : '/login'
    return NextResponse.redirect(new URL(redirectTo, request.url))
  }

  // ── Admin route guard ──
  if (pathname.startsWith('/dashboard/admin')) {
    const { data: adminRow } = await supabase
      .from('admins')
      .select('id')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    if (!adminRow) {
      // Could be a student who navigated here manually
      const { data: studentRow } = await supabase
        .from('students')
        .select('id')
        .eq('auth_user_id', user.id)
        .maybeSingle()
      return NextResponse.redirect(
        new URL(studentRow ? '/dashboard/student' : '/login', request.url)
      )
    }
  }

  // ── Student route guard ──
  if (pathname.startsWith('/dashboard/student')) {
    const { data: studentRow } = await supabase
      .from('students')
      .select('id')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    if (!studentRow) {
      const { data: adminRow } = await supabase
        .from('admins')
        .select('id')
        .eq('auth_user_id', user.id)
        .maybeSingle()
      return NextResponse.redirect(
        new URL(adminRow ? '/dashboard/admin' : '/login/student', request.url)
      )
    }
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
