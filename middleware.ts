import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

export async function middleware(request: NextRequest) {
  const response = NextResponse.next();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return request.cookies.get(name)?.value;
        },
        set(name: string, value: string, options: any) {
          response.cookies.set({
            name,
            value,
            ...options,
          });
        },
        remove(name: string, options: any) {
          response.cookies.set({
            name,
            value: '',
            ...options,
            maxAge: 0,
          });
        },
      },
    }
  );

  const {
     { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;

  const isDashboardRoute = pathname.startsWith('/dashboard');
  const isAdminRoute = pathname.startsWith('/dashboard/admin');
  const isStudentRoute = pathname.startsWith('/dashboard/student');
  const isLoginRoute = pathname === '/login';
  const isStudentLoginRoute = pathname === '/login/student';

  if (isDashboardRoute && !user) {
    const url = request.nextUrl.clone();
    url.pathname = isStudentRoute ? '/login/student' : '/login';
    return NextResponse.redirect(url);
  }

  if (user && (isLoginRoute || isStudentLoginRoute)) {
    const role = String(user.app_metadata?.role || '').toLowerCase();
    const url = request.nextUrl.clone();

    if (role === 'admin') {
      url.pathname = '/dashboard/admin';
      return NextResponse.redirect(url);
    }

    if (role === 'student') {
      url.pathname = '/dashboard/student';
      return NextResponse.redirect(url);
    }
  }

  if (user && isAdminRoute) {
    const role = String(user.app_metadata?.role || '').toLowerCase();

    if (role !== 'admin') {
      const url = request.nextUrl.clone();
      url.pathname = '/dashboard/student';
      return NextResponse.redirect(url);
    }
  }

  if (user && isStudentRoute) {
    const role = String(user.app_metadata?.role || '').toLowerCase();

    if (role !== 'student') {
      const url = request.nextUrl.clone();
      url.pathname = '/dashboard/admin';
      return NextResponse.redirect(url);
    }
  }

  return response;
}

export const config = {
  matcher: ['/dashboard/:path*', '/login', '/login/student'],
};
