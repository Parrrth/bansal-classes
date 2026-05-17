// proxy.ts — Next.js 16 route-level auth proxy
// With Next.js 16+ the framework prefers proxy.ts as the single entry
// point for middleware-like routing. We therefore REMOVE the root
// middleware.ts file and keep only this proxy file.
//
// Route matrix:
//   Public  (no auth needed): /, /portal, /login, /login/student,
//                              /auth/**, /reset-password, /maintenance
//   Admin   (must be admin):  /dashboard/admin/**, /admin/**
//   Student (must be student): /dashboard/student/**
//   Other authenticated:      block unauthenticated, allow authenticated

import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

function url(request: NextRequest, path: string) {
  return new URL(path, request.url)
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  // 1. Skip API routes — they handle their own auth
  if (pathname.startsWith('/api/')) return NextResponse.next()

  // 2. Always-passthrough routes (no auth check needed)
  const alwaysPublic = [
    pathname === '/',
    pathname.startsWith('/auth/'),
    pathname === '/reset-password',
    pathname === '/maintenance',
    pathname.startsWith('/_next/'),
  ]
  if (alwaysPublic.some(Boolean)) return NextResponse.next()

  // 3. Supabase client with cookie refresh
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
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  const isPortal       = pathname === '/portal'
  const isAdminLogin   = pathname === '/login'
  const isStudentLogin = pathname === '/login/student'
  const isLoginPage    = isAdminLogin || isStudentLogin || isPortal
  const isAdminRoute   = pathname.startsWith('/dashboard/admin') || pathname.startsWith('/admin')
  const isStudentRoute = pathname.startsWith('/dashboard/student')

  if (isLoginPage) {
    if (!user) return supabaseResponse

    const { data: adminRow } = await supabase
      .from('admins')
      .select('id')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    if (adminRow) return NextResponse.redirect(url(request, '/dashboard/admin'))

    const { data: studentRow } = await supabase
      .from('students')
      .select('id')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    if (studentRow) return NextResponse.redirect(url(request, '/dashboard/student'))

    await supabase.auth.signOut()
    return NextResponse.redirect(url(request, '/portal'))
  }

  if (!user) {
    const redirectTo = isStudentRoute ? '/portal?tab=student' : '/portal?tab=admin'
    return NextResponse.redirect(url(request, redirectTo))
  }

  if (isAdminRoute) {
    const { data: adminRow } = await supabase
      .from('admins')
      .select('id')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    if (!adminRow) {
      const { data: studentRow } = await supabase
        .from('students')
        .select('id')
        .eq('auth_user_id', user.id)
        .maybeSingle()

      return NextResponse.redirect(
        url(request, studentRow ? '/dashboard/student' : '/portal')
      )
    }
  }

  if (isStudentRoute) {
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
        url(request, adminRow ? '/dashboard/admin' : '/portal')
      )
    }
  }

  return supabaseResponse
}

export const config = {
  // Same matcher as before; Next.js 16 will apply this to proxy.ts automatically.
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
