// src/app/api/admin/create-student-auth/route.ts
// @ts-nocheck
import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL as string,
      process.env.SUPABASE_SERVICE_ROLE_KEY as string
    );

    const body = await request.json();
    const { email, password, studentId, studentName } = body;

    if (!email || !password || !studentId) {
      return NextResponse.json(
        { error: 'email, password, and studentId are required' },
        { status: 400 }
      );
    }

    // 1. Create Supabase Auth user
    const {  authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });

    if (authError) {
      return NextResponse.json({ error: authError.message }, { status: 500 });
    }

    // 2. Create row in public.users (role = student)
    const { error: userInsertError } = await supabaseAdmin
      .from('users')
      .insert([{
        auth_user_id: authData.user.id,
        role: 'student',
        name: studentName || null,
        full_name: studentName || null,
        email: email,
        student_id: studentId,
        is_temp_password: true,
        force_password_reset: true,
        is_active: true,
        temp_password_expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      }]);

    if (userInsertError) {
      await supabaseAdmin.auth.admin.deleteUser(authData.user.id);
      return NextResponse.json({ error: userInsertError.message }, { status: 500 });
    }

    // 3. Update students table with auth_user_id
    const { error: studentUpdateError } = await supabaseAdmin
      .from('students')
      .update({
        auth_user_id: authData.user.id,
        is_login_enabled: true,
        is_temp_password: true,
        force_password_reset: true,
        updated_at: new Date().toISOString(),
      })
      .eq('id', studentId);

    if (studentUpdateError) {
      return NextResponse.json({ error: studentUpdateError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, authUserId: authData.user.id });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Unknown error' }, { status: 500 });
  }
}
