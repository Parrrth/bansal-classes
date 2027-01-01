// proxy.ts — Next.js 16 route-level auth proxy
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'
import { findPublicTenant, slugFromHost, type PublicTenant } from '@/lib/publicTenant'
import { instituteInactive } from '@/lib/tenantAccess'

function redirectTo(request: NextRequest, path: string) {
  return NextResponse.redirect(new URL(path, request.url))
}

const PROTECTED_PREFIXES = [
  '/dashboard/',
  '/admin/',
  '/account/',
  '/login',
  '/portal',
]

function isAlwaysPublic(pathname: string): boolean {
  return (
    pathname === '/' ||
    pathname.startsWith('/auth/') ||
    pathname === '/maintenance' ||
    !PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  )
}

/** A student's institute in maintenance. A failed lookup never locks anyone out. */
async function inMaintenance(tenantId: string | null): Promise<boolean> {
  if (!tenantId) return false
  const { data, error } = await serviceDb().from('tenant_settings').select('maintenance_mode').eq('id', tenantId).maybeSingle()
  if (error) console.error('[proxy] settings lookup failed:', error.message)
  return !!data?.maintenance_mode
}

function serviceDb() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

/** Institute at this address: null when there is none, undefined when the lookup failed. */
async function visitedTenant(host: string | null): Promise<PublicTenant | null | undefined> {
  try {
    return await findPublicTenant(serviceDb(), host)
  } catch (err) {
    console.error('[proxy]', err)
    return undefined
  }
}

function noticePage(status: number, title: string, text: string) {
  return new NextResponse(`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>${title}</title></head>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;font-family:system-ui,sans-serif;background:#f8fafc;color:#111827">
<main style="max-width:26rem;padding:1.5rem;text-align:center"><h1 style="font-size:1.5rem">${title}</h1>
<p style="color:#4b5563;line-height:1.6">${text}</p></main>
</body></html>`, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } })
}

/** Pages visitors see. Login stays open during maintenance so admins can get in. */
function isVisitorPage(pathname: string): boolean {
  return isAlwaysPublic(pathname) && pathname !== '/maintenance' && !pathname.startsWith('/auth/') && !pathname.includes('.')
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (pathname.startsWith('/api/')) return NextResponse.next()

  if (
    pathname.startsWith('/_next/') ||
    pathname.startsWith('/favicon') ||
    /\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$/.test(pathname)
  ) return NextResponse.next()

  const host = request.headers.get('host')
  const visitorPage = isVisitorPage(pathname)
  const visited = visitorPage || slugFromHost(host) ? await visitedTenant(host) : undefined
  if (visited === null && slugFromHost(host)) {
    return noticePage(404, 'Institute not found', 'No institute uses this web address. Please check the spelling, or ask your institute for the correct link.')
  }
  if (visited?.deactivated_at) {
    return noticePage(503, 'Website not available', 'This institute is inactive at the moment. Please contact the institute directly.')
  }

  // An admin previewing a website page. It needs the signed-in user, and works during maintenance.
  const isPreview = visitorPage && pathname !== '/' && request.nextUrl.searchParams.has('preview')

  if (visitorPage && !isPreview) {
    if (visited?.maintenance_mode) return redirectTo(request, '/maintenance')
    if (pathname === '/' && visited?.landing_page_enabled === false) return redirectTo(request, '/portal')
  }

  if (isAlwaysPublic(pathname) && !isPreview) return NextResponse.next()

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

  if (isPreview) {
    const { data: adminRow } = user
      ? await serviceClient.from('admins').select('is_active, must_change_password').eq('auth_user_id', user.id).maybeSingle()
      : { data: null }
    if (adminRow?.is_active && !adminRow.must_change_password) return supabaseResponse

    // Everyone else gets the page as visitors see it
    const live = redirectTo(request, pathname)
    supabaseResponse.cookies.getAll().forEach(cookie => live.cookies.set(cookie))
    return live
  }

  const isPortal       = pathname === '/portal'
  const isAdminLogin   = pathname === '/login'
  const isStudentLogin = pathname === '/login/student'
  const isLoginPage    = isPortal || isAdminLogin || isStudentLogin

  const isAdminRoute      = pathname.startsWith('/dashboard/admin') || pathname.startsWith('/admin')
  const isInstitutesRoute = pathname.startsWith('/admin/superadmin')
  const isAccountRoute    = pathname.startsWith('/account/')
  const isStudentRoute    = pathname.startsWith('/dashboard/student')

  if (isLoginPage) {
    if (!user) return supabaseResponse

    // The login the visitor asked for, if any. Someone signed in with the other kind of account
    // gets that login page, not their current dashboard.
    const tab = request.nextUrl.searchParams.get('tab')
    const wanted = isStudentLogin ? 'student' : tab === 'student' || tab === 'admin' ? tab : null

    const { data: adminRow } = await serviceClient
      .from('admins')
      .select('role, is_active, tenant_id')
      .eq('auth_user_id', user.id)
      .maybeSingle()
    if (adminRow?.is_active && await instituteInactive(serviceClient, adminRow.tenant_id)) return supabaseResponse

    if (adminRow?.is_active && wanted !== 'student') {
      return redirectTo(request, '/dashboard/admin')
    }

    const { data: studentRow } = await serviceClient
      .from('students')
      .select('account_status, is_login_enabled, must_change_password, tenant_id')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    if (studentRow?.account_status === 'ACTIVE' && studentRow.is_login_enabled) {
      if (wanted === 'admin' || await instituteInactive(serviceClient, studentRow.tenant_id)) return supabaseResponse
      // Keep the login page open, so an admin can still sign in on a student's device
      if (await inMaintenance(studentRow.tenant_id)) return supabaseResponse
      const dest = studentRow.must_change_password ? '/dashboard/student/change-password' : '/dashboard/student'
      return redirectTo(request, dest)
    }

    if (adminRow?.is_active) return supabaseResponse

    await supabase.auth.signOut()
    return redirectTo(request, '/portal?error=account_inactive')
  }

  if (!user) {
    const dest = isStudentRoute ? '/portal?tab=student' : '/portal?tab=admin'
    return redirectTo(request, dest)
  }

  if (isAdminRoute || isAccountRoute) {
    const { data: adminRow } = await serviceClient
      .from('admins')
      .select('id, is_active, must_change_password, tenant_id')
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

    if (await instituteInactive(serviceClient, adminRow.tenant_id)) {
      await supabase.auth.signOut()
      return redirectTo(request, '/portal?tab=admin&error=institute_inactive')
    }

    if (isAccountRoute) return supabaseResponse

    // A temporary password opens nothing but the page that replaces it
    if (adminRow.must_change_password) return redirectTo(request, '/account/password')

    // Institutes belong to the platform team, not to an institute's superadmin
    if (isInstitutesRoute) {
      const { data: owner } = await serviceClient.from('platform_owners').select('admin_id').eq('admin_id', adminRow.id).maybeSingle()
      if (!owner) return redirectTo(request, '/dashboard/admin')
    }

    return supabaseResponse
  }

  if (isStudentRoute) {
    const { data: studentRow } = await serviceClient
      .from('students')
      .select('id, account_status, is_login_enabled, must_change_password, tenant_id')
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

    if (await instituteInactive(serviceClient, studentRow.tenant_id)) {
      await supabase.auth.signOut()
      return redirectTo(request, '/portal?tab=student&error=institute_inactive')
    }

    if (await inMaintenance(studentRow.tenant_id)) return redirectTo(request, '/maintenance')

    // A temporary password opens nothing but the page that replaces it
    if (studentRow.must_change_password && pathname !== '/dashboard/student/change-password') {
      return redirectTo(request, '/dashboard/student/change-password')
    }

    return supabaseResponse
  }

  return supabaseResponse
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}