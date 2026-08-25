// proxy.ts — Next.js 16 route-level auth proxy
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'

function redirectTo(request: NextRequest, path: string) {
  return NextResponse.redirect(new URL(path, request.url))
}

const PROTECTED_PREFIXES = [
  '/dashboard/',
  '/admin/',
  '/login',
  '/portal',
  '/register',
  '/reset-password',
]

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

  if (pathname.startsWith('/api/')) return NextResponse.next()

  if (
    pathname.startsWith('/_next/') ||
    pathname.startsWith('/favicon') ||
    /\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$/.test(pathname)
  ) return NextResponse.next()

  if (isAlwaysPublic(pathname)) return NextResponse.next()

  let supabaseResponse = NextResponse.next({ request })

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !key || !serviceKey) {
    throw new Error('Critical Error: Missing Supabase environment variables in proxy.ts')
  }

  // Standard client for cookie management
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() { return request.cookies.getAll() },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        supabaseResponse = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        )
      },
    },
  })

  // Authenticate token validity
  const { data: { user } } = await supabase.auth.getUser()

  // STRICT BYPASS: Use service client for routing authorization to prevent RLS recursion
  const serviceClient = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  })

  const isPortal       = pathname === '/portal'
  const isAdminLogin   = pathname === '/login'
  const isStudentLogin = pathname === '/login/student'
  const isLoginPage    = isPortal || isAdminLogin || isStudentLogin

  const isAdminRoute      = pathname.startsWith('/dashboard/admin') || pathname.startsWith('/admin')
  const isSuperAdminRoute = pathname.startsWith('/admin/superadmin')
  const isStudentRoute    = pathname.startsWith('/dashboard/student')

  if (isLoginPage) {
    if (!user) return supabaseResponse

    const { data: adminRow } = await serviceClient
      .from('admins')
      .select('role, is_active')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    if (adminRow?.is_active) {
      return redirectTo(request, '/dashboard/admin')
    }

    const { data: studentRow } = await serviceClient
      .from('students')
      .select('account_status, is_login_enabled, must_change_password')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    if (studentRow?.account_status === 'ACTIVE' && studentRow.is_login_enabled) {
      const dest = studentRow.must_change_password ? '/dashboard/student/change-password' : '/dashboard/student'
      return redirectTo(request, dest)
    }

    await supabase.auth.signOut()
    return redirectTo(request, '/portal?error=account_inactive')
  }

  if (!user) {
    const dest = isStudentRoute ? '/portal?tab=student' : '/portal?tab=admin'
    return redirectTo(request, dest)
  }

  if (isAdminRoute) {
    const { data: adminRow } = await serviceClient
      .from('admins')
      .select('id, role, is_active')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    if (!adminRow) {
      const { data: studentRow } = await serviceClient
        .from('students')
        .select('id, account_status, is_login_enabled')
        .eq('auth_user_id', user.id)
        .maybeSingle()

      return redirectTo(request, (studentRow?.account_status === 'ACTIVE' && studentRow.is_login_enabled) ? '/dashboard/student' : '/portal')
    }

    if (!adminRow.is_active) {
      await supabase.auth.signOut()
      return redirectTo(request, '/portal?error=access_denied')
    }

    if (isSuperAdminRoute && adminRow.role !== 'superadmin') {
      return redirectTo(request, '/dashboard/admin')
    }

    return supabaseResponse
  }

  if (isStudentRoute) {
    const { data: studentRow } = await serviceClient
      .from('students')
      .select('id, account_status, is_login_enabled')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    if (!studentRow) {
      const { data: adminRow } = await serviceClient
        .from('admins')
        .select('id, is_active')
        .eq('auth_user_id', user.id)
        .maybeSingle()

      return redirectTo(request, adminRow?.is_active ? '/dashboard/admin' : '/portal')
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
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}