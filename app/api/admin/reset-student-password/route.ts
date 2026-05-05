// src/app/api/admin/reset-student-password/route.ts
// @ts-nocheck
import { createClient } from '@/lib/supabase/client';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL as string,
      process.env.SUPABASE_SERVICE_ROLE_KEY as string
    );

    const body = await request.json();
    const { studentId, newPassword } = body;

    if (!studentId || !newPassword) {
      return NextResponse.json({ error: 'studentId and newPassword are required' }, { status: 400 });
    }

    // Get the student's auth_user_id from students table
    const { data: student, error: fetchError } = await supabaseAdmin
      .from('students')
      .select('auth_user_id')
      .eq('id', studentId)
      .single();

    if (fetchError || !student?.auth_user_id) {
      return NextResponse.json({ error: 'Student not found or has no auth account' }, { status: 404 });
    }

    // Update password in Supabase Auth using service role
    const { error: authError } = await supabaseAdmin.auth.admin.updateUserById(
      student.auth_user_id,
      { password: newPassword }
    );

    if (authError) {
      return NextResponse.json({ error: authError.message }, { status: 500 });
    }

    // Mark force_password_reset on students table
    const { error: updateError } = await supabaseAdmin
      .from('students')
      .update({
        is_temp_password: true,
        force_password_reset: true,
        temp_password_expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', studentId);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Unknown error' }, { status: 500 });
  }
}
