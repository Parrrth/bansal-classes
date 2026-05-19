// proxy.ts — Next.js 16 route-level auth proxy
// Single entry point for all auth/routing logic.
// No middleware.ts must exist alongside this file.
//
// Route matrix:
//   Public  : /, /portal, /login, /login/student, /auth/**, /reset-password, /maintenance
//   Admin   : /dashboard/admin/**, /admin/** (requires active admin)
//   Student : /dashboard/student/**  (requires active student, ACTIVE status + login enabled)
//   Superadmin: /admin/superadmin/** (requires role = superadmin)

import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

function redirectTo(request: NextRequest, path: string) {
  return NextResponse.redirect(new URL(path, request.url))
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  // ── Skip: API routes handle their own auth ─────────────────────────────
  if (pathname.startsWith('/api/')) return NextResponse.next()

  // ── Skip: static assets, Next internals ────────────────────────────────
  if (
    pathname.startsWith('/_next/') ||
    pathname.startsWith('/favicon') ||
    /\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$/.test(pathname)
  ) return NextResponse.next()

  // ── Always-public routes ────────────────────────────────────────────────
  if (
    pathname === '/' ||
    pathname.startsWith('/auth/') ||
    pathname === '/reset-password' ||
    pathname === '/maintenance'
  ) return NextResponse.next()

  // ── Build Supabase client with proper cookie refresh ───────────────────
  // IMPORTANT: supabaseResponse must be reassigned inside setAll so the
  // refreshed session cookies are attached to the SAME response we return.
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
          // Rebuild supabaseResponse so refreshed cookies are on it
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Always call getUser() — never getSession() — to validate JWT server-side
  const { data: { user } } = await supabase.auth.getUser()

  const isPortal       = pathname === '/portal'
  const isAdminLogin   = pathname === '/login'
  const isStudentLogin = pathname === '/login/student'
  const isLoginPage    = isPortal || isAdminLogin || isStudentLogin
  const isAdminRoute   = pathname.startsWith('/dashboard/admin') || pathname.startsWith('/admin')
  const isSuperAdminRoute = pathname.startsWith('/admin/superadmin')
  const isStudentRoute = pathname.startsWith('/dashboard/student')

  // ── Login pages: redirect already-logged-in users ──────────────────────
  if (isLoginPage) {
    if (!user) return supabaseResponse

    // Check admin first
    const { data: adminRow } = await supabase
      .from('admins')
      .select('role, is_active')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    if (adminRow?.is_active) {
      return redirectTo(request,
        adminRow.role === 'superadmin' ? '/admin/superadmin' : '/dashboard/admin'
      )
    }

    // Check student
    const { data: studentRow } = await supabase
      .from('students')
      .select('account_status, is_login_enabled')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    if (studentRow?.account_status === 'ACTIVE' && studentRow.is_login_enabled) {
      return redirectTo(request, '/dashboard/student')
    }

    // Logged in but no valid profile — sign out and stay on portal
    await supabase.auth.signOut()
    return redirectTo(request, '/portal?error=account_inactive')
  }

  // ── Unauthenticated: redirect to portal ────────────────────────────────
  if (!user) {
    const dest = isStudentRoute ? '/portal?tab=student' : '/portal?tab=admin'
    return redirectTo(request, dest)
  }

  // ── Admin routes ────────────────────────────────────────────────────────
  if (isAdminRoute) {
    const { data: adminRow } = await supabase
      .from('admins')
      .select('id, role, is_active')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    // Not an admin at all
    if (!adminRow) {
      // Maybe they're a student — send them home
      const { data: studentRow } = await supabase
        .from('students')
        .select('id, account_status, is_login_enabled')
        .eq('auth_user_id', user.id)
        .maybeSingle()

      return redirectTo(request,
        (studentRow?.account_status === 'ACTIVE' && studentRow.is_login_enabled)
          ? '/dashboard/student'
          : '/portal'
      )
    }

    // Admin is suspended
    if (!adminRow.is_active) {
      await supabase.auth.signOut()
      return redirectTo(request, '/portal?error=access_denied')
    }

    // Superadmin-only routes
    if (isSuperAdminRoute && adminRow.role !== 'superadmin') {
      return redirectTo(request, '/dashboard/admin')
    }

    return supabaseResponse
  }

  // ── Student routes ──────────────────────────────────────────────────────
  if (isStudentRoute) {
    const { data: studentRow } = await supabase
      .from('students')
      .select('id, account_status, is_login_enabled')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    // Not a student — check if admin
    if (!studentRow) {
      const { data: adminRow } = await supabase
        .from('admins')
        .select('id, is_active')
        .eq('auth_user_id', user.id)
        .maybeSingle()

      return redirectTo(request,
        adminRow?.is_active ? '/dashboard/admin' : '/portal'
      )
    }

    // Student account inactive or login disabled
    if (studentRow.account_status !== 'ACTIVE' || !studentRow.is_login_enabled) {
      await supabase.auth.signOut()
      return redirectTo(request, '/portal?error=account_inactive')
    }

    return supabaseResponse
  }

  // ── All other authenticated routes — allow ──────────────────────────────
  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}