// middleware.ts  (root of project, next to next.config.ts)
import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  let response = NextResponse.next({ request })

  // Build a Supabase client that can read/write cookies on the response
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
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // IMPORTANT: getUser() — not getSession() — is required for secure server-side checks
  const { data: { user } } = await supabase.auth.getUser()

  const isAuthRoute = pathname === '/login' || pathname === '/student-login'
  const isAdminRoute = pathname.startsWith('/dashboard/admin')
  const isStudentRoute = pathname.startsWith('/dashboard/student')

  // Not logged in → always allow login pages; block dashboard routes
  if (!user) {
    if (isAdminRoute) {
      return NextResponse.redirect(new URL('/login', request.url))
    }
    if (isStudentRoute) {
      return NextResponse.redirect(new URL('/student-login', request.url))
    }
    return response
  }

  // Logged in → fetch role from public.users (single query, no recursion risk)
  const { data: userRow } = await supabase
    .from('users')
    .select('role')
    .eq('auth_user_id', user.id)
    .single()

  const role = userRow?.role ?? null

  // Logged-in user visiting login pages → redirect to their dashboard
  if (isAuthRoute) {
    if (role === 'admin') {
      return NextResponse.redirect(new URL('/dashboard/admin', request.url))
    }
    if (role === 'student') {
      return NextResponse.redirect(new URL('/dashboard/student', request.url))
    }
    // role is null (account not configured) → let them stay on login page
    // so they see the error when the form submits
    return response
  }

  // Admin route guard
  if (isAdminRoute && role !== 'admin') {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  // Student route guard
  if (isStudentRoute && role !== 'student') {
    return NextResponse.redirect(new URL('/student-login', request.url))
  }

  return response
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}