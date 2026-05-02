// src/app/api/admin/save-attendance/route.ts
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
  const role = String((user.app_metadata || {}).role || '').toLowerCase();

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

    const selectedBatchId = String(body?.selectedBatchId ?? '').trim();
    const selectedDate = String(body?.selectedDate ?? '').trim();
    const lectureSlot = String(body?.lectureSlot ?? '').trim();
    const rows = Array.isArray(body?.rows) ? body.rows : [];

    if (!selectedBatchId || !selectedDate || !lectureSlot) {
      return NextResponse.json(
        { error: 'Batch, date, and lecture slot are required.' },
        { status: 400 }
      );
    }

    if (!rows.length) {
      return NextResponse.json(
        { error: 'No attendance rows provided.' },
        { status: 400 }
      );
    }

    const normalizedRows = rows.map((row: any) => ({
      student_id: String(row.student_id ?? '').trim(),
      date: selectedDate,
      lecture_slot: lectureSlot,
      status:
        String(row.status ?? '').toUpperCase() === 'ABSENT'
          ? 'ABSENT'
          : 'PRESENT',
    }));

    const invalidRow = normalizedRows.find((row: any) => !row.student_id);

    if (invalidRow) {
      return NextResponse.json(
        { error: 'Each attendance row must include student_id.' },
        { status: 400 }
      );
    }

    const studentIds = normalizedRows.map((row: any) => row.student_id);

    const studentCheck = await supabaseAdmin
      .from('students')
      .select('id, batch_id')
      .in('id', studentIds);

    if (studentCheck.error) {
      return NextResponse.json(
        { error: studentCheck.error.message },
        { status: 500 }
      );
    }

    const invalidBatchStudent = (studentCheck.data || []).find(
      (student: any) => String(student.batch_id ?? '') !== selectedBatchId
    );

    if (invalidBatchStudent) {
      return NextResponse.json(
        { error: 'One or more students do not belong to the selected batch.' },
        { status: 400 }
      );
    }

    const saveResult = await supabaseAdmin
      .from('attendance')
      .upsert(normalizedRows, {
        onConflict: 'student_id,date,lecture_slot',
      });

    if (saveResult.error) {
      return NextResponse.json(
        { error: saveResult.error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Attendance saved successfully.',
    });
  } catch (error) {
    console.log(error);

    return NextResponse.json(
      { error: 'Unexpected server error while saving attendance.' },
      { status: 500 }
    );
  }
}
