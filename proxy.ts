// proxy.ts — Next.js 16 route-level auth proxy
// No middleware.ts must exist alongside this file.
//
// Route matrix:
//   Public      : /, /about, /faq, /contact (CMS pages), /portal, /login,
//                 /login/student, /auth/**, /reset-password, /maintenance
//   Superadmin  : /admin/superadmin/** (superadmin role only) + full /dashboard/admin/** access
//   Admin       : /dashboard/admin/** (any active admin including superadmin)
//   Student     : /dashboard/student/** (active students only)

import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

function redirectTo(request: NextRequest, path: string) {
  return NextResponse.redirect(new URL(path, request.url))
}

// ── Known protected route prefixes ──────────────────────────────────────────
const PROTECTED_PREFIXES = [
  '/dashboard/',
  '/admin/',
  '/login',
  '/portal',
  '/register',
  '/reset-password',
]

// ── Always-public pathnames (exact or prefix) ────────────────────────────────
function isAlwaysPublic(pathname: string): boolean {
  return (
    pathname === '/' ||
    pathname.startsWith('/auth/') ||
    pathname === '/maintenance' ||
    !PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  )
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  // ── Skip: API routes handle their own auth ──────────────────────────────
  if (pathname.startsWith('/api/')) return NextResponse.next()

  // ── Skip: static assets ─────────────────────────────────────────────────
  if (
    pathname.startsWith('/_next/') ||
    pathname.startsWith('/favicon') ||
    /\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$/.test(pathname)
  ) return NextResponse.next()

  // ── Always-public routes (includes CMS pages) ────────────────────────────
  if (isAlwaysPublic(pathname)) return NextResponse.next()

  let supabaseResponse = NextResponse.next({ request })

  // ── 1. HARDENED: Fail-fast environment variables ──
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!url || !key) {
    throw new Error('Critical Error: Missing Supabase environment variables in proxy.ts')
  }

  // ── Build Supabase client with correct cookie refresh ────────────────────
  const supabase = createServerClient(
    url,
    key,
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

  // ── 2. SECURE: Token refresh & user verification ──
  const { data: { user } } = await supabase.auth.getUser()

  const isPortal       = pathname === '/portal'
  const isAdminLogin   = pathname === '/login'
  const isStudentLogin = pathname === '/login/student'
  const isLoginPage    = isPortal || isAdminLogin || isStudentLogin

  const isAdminRoute      = pathname.startsWith('/dashboard/admin') || pathname.startsWith('/admin')
  const isSuperAdminRoute = pathname.startsWith('/admin/superadmin')
  const isStudentRoute    = pathname.startsWith('/dashboard/student')

  // ── Login pages: redirect already-logged-in users ────────────────────────
  if (isLoginPage) {
    if (!user) return supabaseResponse

    const { data: adminRow } = await supabase
      .from('admins')
      .select('role, is_active')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    if (adminRow?.is_active) {
      return redirectTo(request, '/dashboard/admin')
    }

    const { data: studentRow } = await supabase
      .from('students')
      .select('account_status, is_login_enabled, must_change_password')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    if (studentRow?.account_status === 'ACTIVE' && studentRow.is_login_enabled) {
      const dest = studentRow.must_change_password
        ? '/dashboard/student/change-password'
        : '/dashboard/student'
      return redirectTo(request, dest)
    }

    await supabase.auth.signOut()
    return redirectTo(request, '/portal?error=account_inactive')
  }

  // ── Unauthenticated ──────────────────────────────────────────────────────
  if (!user) {
    const dest = isStudentRoute ? '/portal?tab=student' : '/portal?tab=admin'
    return redirectTo(request, dest)
  }

  // ── Admin + Superadmin routes ─────────────────────────────────────────────
  if (isAdminRoute) {
    const { data: adminRow } = await supabase
      .from('admins')
      .select('id, role, is_active')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    // Not an admin at all — check if they're a student
    if (!adminRow) {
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

    // Suspended admin
    if (!adminRow.is_active) {
      await supabase.auth.signOut()
      return redirectTo(request, '/portal?error=access_denied')
    }

    // Non-superadmin trying to hit /admin/superadmin
    if (isSuperAdminRoute && adminRow.role !== 'superadmin') {
      return redirectTo(request, '/dashboard/admin')
    }

    return supabaseResponse
  }

  // ── Student routes ────────────────────────────────────────────────────────
  if (isStudentRoute) {
    const { data: studentRow } = await supabase
      .from('students')
      .select('id, account_status, is_login_enabled')
      .eq('auth_user_id', user.id)
      .maybeSingle()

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

    if (studentRow.account_status !== 'ACTIVE' || !studentRow.is_login_enabled) {
      await supabase.auth.signOut()
      return redirectTo(request, '/portal?error=account_inactive')
    }

    return supabaseResponse
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}