// app/api/admin/create-student/route.ts
// Single atomic endpoint: creates auth.users + public.students

import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { appendAuditLog } from '@/lib/auditLog'

export async function POST(req: NextRequest) {
  // ── Auth check ─────────────────────────────────────────
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user)
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: adminRow } = await supabase
    .from('admins')
    .select('id, tenant_id')
    .eq('auth_user_id', user.id)
    .maybeSingle()
  if (!adminRow)
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const body = await req.json()
  const {
    name, student_code, dob, gender, phone, parent_phone, address,
    class_level, stream, batch_id, school_name, admission_date,
    login_email, temp_password, create_login,
    is_login_enabled = true, must_change_password = true,
    account_status = 'ACTIVE',
  } = body

  if (!name?.trim())
    return NextResponse.json({ error: 'Name is required' }, { status: 400 })
  if (!class_level)
    return NextResponse.json({ error: 'Class level is required' }, { status: 400 })
  const classLevelInt = parseInt(class_level)
  if (isNaN(classLevelInt))
    return NextResponse.json({ error: 'Class level must be a number (6–12 or 13 for Dropper)' }, { status: 400 })

  if (create_login) {
    if (!login_email?.trim())
      return NextResponse.json({ error: 'Login email required' }, { status: 400 })
    if (!temp_password || temp_password.length < 6)
      return NextResponse.json({ error: 'Password must be at least 6 characters' }, { status: 400 })
  }

  let authUserId: string | null = null

  const service = createServiceClient()

  try {
    // ── Step 1: Create auth.users (only if login requested) ───
    if (create_login) {
      const { data: authData, error: authErr } =
        await service.auth.admin.createUser({
          email: login_email.trim().toLowerCase(),
          password: temp_password,
          email_confirm: true,
        })
      if (authErr)
        return NextResponse.json({ error: `Auth creation failed: ${authErr.message}` }, { status: 500 })
      authUserId = authData.user.id
    }

    // ── Step 2: Create public.students ─────────────────────
    const { data: newStudent, error: studentErr } = await service
      .from('students')
      .insert({
        tenant_id:             adminRow.tenant_id,   // FIX: was missing → NOT NULL violation
        name:                  name.trim(),
        student_code:          student_code?.trim() || null,
        dob:                   dob || null,
        gender:                gender || null,
        phone:                 phone?.trim() || null,
        parent_phone_whatsapp: parent_phone?.trim() || null,
        address:               address?.trim() || null,
        class_level:           classLevelInt,
        stream:                stream || null,
        batch_id:              batch_id || null,
        school_name:           school_name?.trim() || null,
        admission_date:        admission_date || new Date().toISOString().split('T')[0],
        login_email:           create_login ? login_email.trim().toLowerCase() : null,
        is_login_enabled:      create_login ? is_login_enabled : false,
        must_change_password:  create_login ? must_change_password : false,
        account_status,
        auth_user_id:          authUserId,
      })
      .select('id')
      .single()

    if (studentErr || !newStudent) {
      if (authUserId) await service.auth.admin.deleteUser(authUserId)
      return NextResponse.json({ error: `Student record creation failed: ${studentErr?.message}` }, { status: 500 })
    }

    const response = NextResponse.json({
      success: true,
      studentId: newStudent.id,
      authUserId,
    }, { status: 201 })

    // ── Audit log (non-fatal, fire after response) ──────────
    void appendAuditLog({
      tenant_id:      adminRow.tenant_id,
      actor_admin_id: adminRow.id,
      action_type:    'student_created',
      target_type:    'student',
      target_id:      newStudent.id,
      target_label:   name.trim(),
      metadata: {
        student_code: student_code?.trim() || null,
        class_level:  classLevelInt,
        stream:       stream || null,
        batch_id:     batch_id || null,
        has_login:    !!create_login,
        account_status,
      },
      ip_address: req.headers.get('x-forwarded-for') ?? req.headers.get('x-real-ip') ?? undefined,
      user_agent: req.headers.get('user-agent') ?? undefined,
    })

    return response

  } catch (err: any) {
    if (authUserId) await service.auth.admin.deleteUser(authUserId)
    console.error('[create-student]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
