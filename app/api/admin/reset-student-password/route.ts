// src/app/api/admin/reset-student-password/route.ts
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

function getBearerToken(request: Request) {
  const authHeader = request.headers.get('authorization') || '';
  const isBearer = authHeader.toLowerCase().startsWith('bearer ');
  if (!isBearer) return null;
  return authHeader.slice(7).trim();
}

async function requireAdminUser(request: Request) {
  const accessToken = getBearerToken(request);

  if (!accessToken) {
    return { ok: false, status: 401, error: 'Missing access token.' };
  }

  const userResult = await supabaseAdmin.auth.getUser(accessToken);

  if (userResult.error || !userResult.data.user) {
    return { ok: false, status: 401, error: 'Invalid or expired session.' };
  }

  const user = userResult.data.user;
  const appMetadata = (user.app_metadata || {}) as Record<string, any>;
  const role = String(appMetadata.role || '').toLowerCase();

  if (role !== 'admin') {
    return { ok: false, status: 403, error: 'Forbidden. Admin access required.' };
  }

  return { ok: true, user };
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
    const authUserId = String(body?.authUserId ?? '').trim();
    const newPassword = String(body?.newPassword ?? '').trim();

    if (!studentId || !authUserId || !newPassword) {
      return NextResponse.json(
        {
          error: 'studentId, authUserId, and newPassword are required.',
        },
        { status: 400 }
      );
    }

    if (newPassword.length < 6) {
      return NextResponse.json(
        {
          error: 'Password must be at least 6 characters.',
        },
        { status: 400 }
      );
    }

    const authUpdateResult = await supabaseAdmin.auth.admin.updateUserById(
      authUserId,
      {
        password: newPassword,
      }
    );

    if (authUpdateResult.error) {
      return NextResponse.json(
        {
          error: authUpdateResult.error.message,
        },
        { status: 500 }
      );
    }

    const studentUpdateResult = await supabaseAdmin
      .from('students')
      .update({
        must_change_password: true,
      })
      .eq('id', studentId);

    if (studentUpdateResult.error) {
      return NextResponse.json(
        {
          error: studentUpdateResult.error.message,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Student password reset successfully.',
    });
  } catch (error) {
    console.log(error);

    return NextResponse.json(
      {
        error: 'Unexpected server error while resetting student password.',
      },
      { status: 500 }
    );
  }
}
