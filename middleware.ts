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

  // ── Public routes — always allow ──
  const publicRoutes = ['/', '/login', '/student-login', '/student']
  if (publicRoutes.includes(pathname)) {
    // If already logged in, redirect away from login pages
    if (user && (pathname === '/login' || pathname === '/student-login')) {
      const { data: userRow } = await supabase
        .from('users')
        .select('role')
        .eq('auth_user_id', user.id)
        .single()

      const role = userRow?.role
      if (role === 'admin') {
        return NextResponse.redirect(new URL('/dashboard/admin', request.url))
      }
      if (role === 'student') {
        return NextResponse.redirect(new URL('/dashboard/student', request.url))
      }
    }
    return supabaseResponse
  }

  // ── Protected: must be authenticated ──
  if (!user) {
    const isStudentRoute = pathname.startsWith('/dashboard/student')
    const redirectTo = isStudentRoute ? '/student-login' : '/login'
    return NextResponse.redirect(new URL(redirectTo, request.url))
  }

  // ── Role enforcement ──
  if (pathname.startsWith('/dashboard/admin')) {
    const { data: userRow } = await supabase
      .from('users')
      .select('role')
      .eq('auth_user_id', user.id)
      .single()

    if (!userRow || userRow.role !== 'admin') {
      // Student hitting admin route → send to their dashboard
      if (userRow?.role === 'student') {
        return NextResponse.redirect(new URL('/dashboard/student', request.url))
      }
      return NextResponse.redirect(new URL('/login', request.url))
    }
  }

  if (pathname.startsWith('/dashboard/student')) {
    const { data: userRow } = await supabase
      .from('users')
      .select('role')
      .eq('auth_user_id', user.id)
      .single()

    if (!userRow || userRow.role !== 'student') {
      if (userRow?.role === 'admin') {
        return NextResponse.redirect(new URL('/dashboard/admin', request.url))
      }
      return NextResponse.redirect(new URL('/student-login', request.url))
    }
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}