// app/api/admin/create-student-auth/route.ts
// PURPOSE: Link an auth.users account to an existing students row (legacy/add-login flow)
// New student creation goes through /api/admin/create-student instead
import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  try {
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
    const { studentId, email, tempPassword, password } = body

    if (!studentId)
      return NextResponse.json({ error: 'studentId is required' }, { status: 400 })

    const resolvedEmail = email?.trim().toLowerCase()
    if (!resolvedEmail)
      return NextResponse.json({ error: 'Email is required' }, { status: 400 })

    const service = createServiceClient()

    // Look up student_code to use as default password — scoped to tenant
    const { data: studentRow } = await service
      .from('students')
      .select('student_code')
      .eq('id', studentId)
      .eq('tenant_id', adminRow.tenant_id)
      .single()

    // Default password = student_code (uppercase). Falls back to any explicitly passed value.
    const resolvedPassword = tempPassword?.trim() || password?.trim() || studentRow?.student_code || ''

    if (!resolvedPassword || resolvedPassword.length < 6)
      return NextResponse.json({ error: 'Password must be at least 6 characters' }, { status: 400 })

    // 1. Create auth user — password will also be overwritten by the DB trigger
    //    (trg_set_student_default_password) once auth_user_id is linked to students row
    const { data: authData, error: createError } =
      await service.auth.admin.createUser({
        email: resolvedEmail,
        password: resolvedPassword,
        email_confirm: true,
      })

    if (createError || !authData.user)
      return NextResponse.json({ error: createError?.message ?? 'Failed to create auth user' }, { status: 400 })

    const authUserId = authData.user.id

    // 2. Link auth user to existing students row
    const { error: updateError } = await service
      .from('students')
      .update({
        auth_user_id: authUserId,
        login_email: resolvedEmail,
        must_change_password: true,
        is_login_enabled: true,
        account_status: 'ACTIVE',
      })
      .eq('id', studentId)
      .eq('tenant_id', adminRow.tenant_id)

    if (updateError) {
      // Rollback auth user if students update fails
      await service.auth.admin.deleteUser(authUserId)
      return NextResponse.json({ error: updateError.message }, { status: 500 })
    }

    // 3. Explicitly ensure password = student_code (belt-and-suspenders alongside the trigger)
    if (studentRow?.student_code) {
      await service.auth.admin.updateUserById(authUserId, {
        password: studentRow.student_code,
      })
    }

    return NextResponse.json({ success: true, authUserId })
  } catch (err: any) {
    console.error('[create-student-auth]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
