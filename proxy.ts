// proxy.ts — Next.js 15 route-level auth proxy
// Called by middleware.ts (the true Next.js entry point).
//
// Route matrix:
//   Public  (no auth needed): /, /portal, /login, /login/student,
//                              /auth/**, /reset-password, /maintenance
//   Admin   (must be admin):  /dashboard/admin/**, /admin/**
//   Student (must be student): /dashboard/student/**
//   Other authenticated:      block unauthenticated, allow authenticated

import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

// ─── Helpers ────────────────────────────────────────────────────────────────

function url(request: NextRequest, path: string) {
  return new URL(path, request.url)
}

// ─── Main proxy ─────────────────────────────────────────────────────────────

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  // 1. Skip API routes — they handle their own auth
  if (pathname.startsWith('/api/')) return NextResponse.next()

  // 2. Always-passthrough routes (no auth check needed)
  const alwaysPublic = [
    pathname === '/',
    pathname.startsWith('/auth/'),         // Supabase OAuth/magic-link callbacks
    pathname === '/reset-password',
    pathname === '/maintenance',
    pathname.startsWith('/_next/'),        // belt-and-suspenders (matcher already excludes)
  ]
  if (alwaysPublic.some(Boolean)) return NextResponse.next()

  // 3. Build a Supabase client that refreshes the session cookie correctly.
  //    IMPORTANT: setAll must mutate the SAME `supabaseResponse` object that
  //    will be returned — creating a new NextResponse.next() inside setAll
  //    would drop all previously-set cookies.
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
          // Step A: write to the request so downstream server code can read them
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          // Step B: write to the EXISTING supabaseResponse (do NOT create a new one here)
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Always call getUser() — this is what refreshes the session
  const { data: { user } } = await supabase.auth.getUser()

  // ── Classify path ──────────────────────────────────────────────────────────
  const isPortal          = pathname === '/portal'
  const isAdminLogin      = pathname === '/login'
  const isStudentLogin    = pathname === '/login/student'
  const isLoginPage       = isAdminLogin || isStudentLogin || isPortal
  const isAdminRoute      = pathname.startsWith('/dashboard/admin') || pathname.startsWith('/admin')
  const isStudentRoute    = pathname.startsWith('/dashboard/student')

  // ── 4. Login / Portal pages ────────────────────────────────────────────────
  // If the user is already authenticated, redirect them to the right dashboard
  // instead of showing the login form again.
  if (isLoginPage) {
    if (!user) return supabaseResponse // not logged in → show login

    // Determine where to send them based on their role
    const { data: adminRow } = await supabase
      .from('admins')
      .select('id')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    if (adminRow) {
      return NextResponse.redirect(url(request, '/dashboard/admin'))
    }

    const { data: studentRow } = await supabase
      .from('students')
      .select('id')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    if (studentRow) {
      return NextResponse.redirect(url(request, '/dashboard/student'))
    }

    // Authenticated but no matching row → sign them out and show login
    await supabase.auth.signOut()
    return NextResponse.redirect(url(request, '/portal'))
  }

  // ── 5. All other protected routes — must be authenticated ─────────────────
  if (!user) {
    const redirectTo = isStudentRoute ? '/portal?tab=student' : '/portal?tab=admin'
    return NextResponse.redirect(url(request, redirectTo))
  }

  // ── 6. Admin route guard (/dashboard/admin/** and /admin/**) ──────────────
  if (isAdminRoute) {
    const { data: adminRow } = await supabase
      .from('admins')
      .select('id')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    if (!adminRow) {
      // Authenticated but not an admin — check if they're a student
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

  // ── 7. Student route guard (/dashboard/student/**) ────────────────────────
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

  // ── 8. All checks passed — forward with refreshed session cookies ──────────
  return supabaseResponse
}

// ─── Matcher ────────────────────────────────────────────────────────────────
// Run on every page route except static assets.
export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
