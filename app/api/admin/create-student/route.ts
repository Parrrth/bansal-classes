// app/api/admin/create-student/route.ts
// Single atomic endpoint: creates auth.users + public.users + public.students

import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/requireAdmin'
import { createClient } from '@supabase/supabase-js'

const serviceSupabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(req: NextRequest) {
  const { error: adminError } = await requireAdmin(req)
  if (adminError) return NextResponse.json({ error: adminError }, { status: 403 })

  const body = await req.json()
  const {
    name, student_code, dob, gender, phone, parent_phone, address,
    class_level, stream, batch_id, school_name, admission_date,
    login_email, temp_password, create_login,
    is_login_enabled = true, must_change_password = true,
    account_status = 'ACTIVE',
  } = body

  if (!name?.trim()) return NextResponse.json({ error: 'Name is required' }, { status: 400 })
  if (!class_level) return NextResponse.json({ error: 'Class level is required' }, { status: 400 })
  if (create_login) {
    if (!login_email?.trim()) return NextResponse.json({ error: 'Login email required' }, { status: 400 })
    if (!temp_password || temp_password.length < 6)
      return NextResponse.json({ error: 'Password must be at least 6 characters' }, { status: 400 })
  }

  let authUserId: string | null = null
  let publicUserId: string | null = null

  try {
    // ── Step 1: Create auth.users ──────────────────────────
    if (create_login) {
      const { data: authData, error: authErr } = await serviceSupabase.auth.admin.createUser({
        email: login_email.trim().toLowerCase(),
        password: temp_password,
        email_confirm: true,
      })
      if (authErr) return NextResponse.json({ error: `Auth creation failed: ${authErr.message}` }, { status: 500 })
      authUserId = authData.user.id
    }

    // ── Step 2: Create public.users ────────────────────────
    const { data: newUser, error: userErr } = await serviceSupabase
      .from('users')
      .insert({
        email: login_email?.trim().toLowerCase() ?? null,
        full_name: name.trim(),
        name: name.trim(),
        role: 'student',
        auth_user_id: authUserId,
        phone: phone?.trim() ?? null,
        is_temp_password: create_login ? true : false,
        force_password_reset: create_login ? must_change_password : false,
        is_active: true,
      })
      .select('id')
      .single()

    if (userErr || !newUser) {
      // Rollback auth user if we created one
      if (authUserId) await serviceSupabase.auth.admin.deleteUser(authUserId)
      return NextResponse.json({ error: `User profile creation failed: ${userErr?.message}` }, { status: 500 })
    }
    publicUserId = newUser.id

    // ── Step 3: Create public.students ────────────────────
    const { data: newStudent, error: studentErr } = await serviceSupabase
      .from('students')
      .insert({
        name: name.trim(),
        student_code: student_code?.trim() || null,
        dob: dob || null,
        gender: gender || null,
        phone: phone?.trim() || null,
        parent_phone_whatsapp: parent_phone?.trim() || null,
        address: address?.trim() || null,
        class_level: parseInt(class_level) || class_level,
        stream: stream || null,
        batch_id: batch_id || null,
        school_name: school_name?.trim() || null,
        admission_date: admission_date || new Date().toISOString().split('T')[0],
        login_email: create_login ? login_email.trim().toLowerCase() : null,
        auth_user_id: authUserId,
        user_id: publicUserId,
        is_login_enabled: create_login ? is_login_enabled : false,
        must_change_password: create_login ? must_change_password : true,
        is_temp_password: create_login ? true : false,
        force_password_reset: create_login ? must_change_password : false,
        account_status,
        is_active: true,
      })
      .select('id')
      .single()

    if (studentErr || !newStudent) {
      // Rollback both
      await serviceSupabase.from('users').delete().eq('id', publicUserId)
      if (authUserId) await serviceSupabase.auth.admin.deleteUser(authUserId)
      return NextResponse.json({ error: `Student record creation failed: ${studentErr?.message}` }, { status: 500 })
    }

    // ── Step 4: Link student_id back to public.users ──────
    await serviceSupabase
      .from('users')
      .update({ student_id: newStudent.id })
      .eq('id', publicUserId)

    return NextResponse.json({ studentId: newStudent.id, userId: publicUserId }, { status: 201 })
  } catch (err: any) {
    // Best-effort rollback
    if (publicUserId) await serviceSupabase.from('users').delete().eq('id', publicUserId)
    if (authUserId) await serviceSupabase.auth.admin.deleteUser(authUserId)
    return NextResponse.json({ error: err.message ?? 'Unexpected error' }, { status: 500 })
  }
}