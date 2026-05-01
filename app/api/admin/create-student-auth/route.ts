// src/app/api/admin/create-student-auth/route.ts
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL as string,
  process.env.SUPABASE_SERVICE_ROLE_KEY as string,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);

function getBearerToken(request: Request): string | null {
  const authHeader = request.headers.get('authorization') || '';
  const isBearer = authHeader.toLowerCase().startsWith('bearer ');

  if (!isBearer) return null;

  return authHeader.slice(7).trim();
}

async function requireAdminUser(request: Request) {
  const accessToken = getBearerToken(request);

  if (!accessToken) {
    return {
      ok: false,
      status: 401,
      error: 'Missing access token.',
    };
  }

  const userResult = await supabaseAdmin.auth.getUser(accessToken);

  if (userResult.error || !userResult.data.user) {
    return {
      ok: false,
      status: 401,
      error: 'Invalid or expired session.',
    };
  }

  const user = userResult.data.user;
  const appMetadata = (user.app_metadata || {}) as Record<string, unknown>;
  const role = String(appMetadata.role || '').toLowerCase();

  if (role !== 'admin') {
    return {
      ok: false,
      status: 403,
      error: 'Forbidden. Admin access required.',
    };
  }

  return {
    ok: true,
    status: 200,
    error: null,
    user,
  };
}

export async function POST(request: Request) {
  try {
    const adminCheck = await requireAdminUser(request);

    if (!adminCheck.ok) {
      return NextResponse.json(
        { error: adminCheck.error },
        { status: adminCheck.status }
      );
    }

    const body = await request.json();

    const studentId = String(body?.studentId ?? '').trim();
    const email = String(body?.email ?? '').trim().toLowerCase();
    const password = String(body?.password ?? '').trim();

    if (!studentId || !email || !password) {
      return NextResponse.json(
        {
          error: 'studentId, email, and password are required.',
        },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        {
          error: 'Password must be at least 6 characters.',
        },
        { status: 400 }
      );
    }

    const existingStudentResult = await supabaseAdmin
      .from('students')
      .select('id, auth_user_id')
      .eq('id', studentId)
      .single();

    if (existingStudentResult.error) {
      return NextResponse.json(
        {
          error: existingStudentResult.error.message,
        },
        { status: 500 }
      );
    }

    if (existingStudentResult.data?.auth_user_id) {
      return NextResponse.json(
        {
          error: 'This student already has a linked auth user.',
        },
        { status: 400 }
      );
    }

    const createUserResult = await supabaseAdmin.auth.admin.createUser({
      email: email,
      password: password,
      email_confirm: true,
      app_metadata: {
        role: 'student',
      },
    });

    if (createUserResult.error || !createUserResult.data.user) {
      return NextResponse.json(
        {
          error:
            createUserResult.error?.message || 'Failed to create auth user.',
        },
        { status: 500 }
      );
    }

    const authUser = createUserResult.data.user;

    const updateStudentResult = await supabaseAdmin
      .from('students')
      .update({
        auth_user_id: authUser.id,
        login_email: email,
        is_login_enabled: true,
        must_change_password: true,
        account_status: 'ACTIVE',
      })
      .eq('id', studentId);

    if (updateStudentResult.error) {
      return NextResponse.json(
        {
          error: updateStudentResult.error.message,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Student auth user created and linked successfully.',
      auth_user_id: authUser.id,
    });
  } catch (error) {
    console.log(error);

    return NextResponse.json(
      {
        error: 'Unexpected server error while creating student auth user.',
      },
      { status: 500 }
    );
  }
}
