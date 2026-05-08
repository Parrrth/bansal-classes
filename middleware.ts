// middleware.ts — project root
// Server-side route guard. Runs on the Edge before any page renders.
// Rules:
//   /dashboard/admin/* → must be authenticated (any role; layout re-checks admins table)
//   /dashboard/student/* → must be authenticated (any role; layout re-checks students table)
//   /dashboard (root) → must be authenticated → role-based redirect handled by dashboard/page.tsx
//   Unauthenticated on /dashboard/* → redirect to /login
//   / (landing), /login/*, /auth/*, /reset-password → always public
import { createServerClient } from '@supabase/ssr'
import { NextRequest, NextResponse } from 'next/server'

export async function middleware(req: NextRequest) {
  const res = NextResponse.next()
  const { pathname } = req.nextUrl

  // Only gate /dashboard routes
  if (!pathname.startsWith('/dashboard')) return res

  // Build a lightweight Supabase SSR client (reads cookies, no DB queries)
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (cookiesToSet) => {
          cookiesToSet.forEach(({ name, value, options }) => {
            req.cookies.set(name, value)
            res.cookies.set(name, value, options)
          })
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    // Unauthenticated → send to appropriate login
    const loginUrl = req.nextUrl.clone()
    loginUrl.pathname = pathname.startsWith('/dashboard/student')
      ? '/login/student'
      : '/login'
    loginUrl.searchParams.set('next', pathname)
    return NextResponse.redirect(loginUrl)
  }

  // Authenticated — let the layout handle role-specific checks
  // (admin layout checks admins table, student layout checks students table)
  return res
}

export const config = {
  matcher: ['/dashboard/:path*'],
}
