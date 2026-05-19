import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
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
    }
  )

  const { data: { user } } = await supabase.auth.getUser()
  const { pathname } = request.nextUrl

  // Public routes — always allow
  const publicPaths = ['/', '/portal', '/login', '/reset-password', '/maintenance']
  const isPublic = publicPaths.some(p => pathname === p || pathname.startsWith('/api/') || pathname.startsWith('/_next/') || pathname.startsWith('/auth/'))
  
  if (isPublic) return supabaseResponse

  // Not logged in → portal
  if (!user) {
    return NextResponse.redirect(new URL('/portal', request.url))
  }

  // Admin routes
  if (pathname.startsWith('/dashboard/admin') || pathname.startsWith('/admin')) {
    const { data: admin } = await supabase
      .from('admins')
      .select('id, is_active, role')
      .eq('auth_user_id', user.id)
      .single()

    if (!admin || !admin.is_active) {
      await supabase.auth.signOut()
      return NextResponse.redirect(new URL('/portal?error=access_denied', request.url))
    }
    if (admin.role !== 'superadmin' && pathname.startsWith('/admin/superadmin')) {
      return NextResponse.redirect(new URL('/dashboard/admin', request.url))
    }
    return supabaseResponse
  }

  // Student routes
  if (pathname.startsWith('/dashboard/student')) {
    const { data: student } = await supabase
      .from('students')
      .select('id, account_status, is_login_enabled')
      .eq('auth_user_id', user.id)
      .single()

    if (!student || student.account_status !== 'ACTIVE' || !student.is_login_enabled) {
      await supabase.auth.signOut()
      return NextResponse.redirect(new URL('/portal?error=account_inactive', request.url))
    }
    return supabaseResponse
  }

  // Dashboard root — figure out where to send them
  if (pathname === '/dashboard') {
    const { data: admin } = await supabase
      .from('admins')
      .select('role')
      .eq('auth_user_id', user.id)
      .single()
    if (admin) {
      return NextResponse.redirect(new URL(
        admin.role === 'superadmin' ? '/admin/superadmin' : '/dashboard/admin',
        request.url
      ))
    }
    return NextResponse.redirect(new URL('/dashboard/student', request.url))
  }

  return supabaseResponse
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
