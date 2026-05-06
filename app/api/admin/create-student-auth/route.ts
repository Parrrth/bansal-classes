// app/api/admin/create-student-auth/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient as createServerClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  try {
    // Verify the caller is an authenticated admin
    const supabase = await createServerClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data: caller } = await supabase
      .from('users')
      .select('role')
      .eq('auth_user_id', user.id)
      .single()

    if (caller?.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = await req.json()
    const {
      name, email, phone, batchId, tempPassword,
      loginId, address, parentName, parentPhone, dob, gender,
      // legacy support: studentId passed from student-accounts page
      studentId,
      password,
    } = body

    const resolvedEmail = email?.trim().toLowerCase()
    const resolvedPassword = tempPassword?.trim() || password?.trim()

    if (!resolvedEmail || !resolvedPassword) {
      return NextResponse.json(
        { error: 'Email and password are required' },
        { status: 400 }
      )
    }

    if (resolvedPassword.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters' },
        { status: 400 }
      )
    }

    const service = createServiceClient()

    // 1. Create auth user
    const { data: authData, error: createError } =
      await service.auth.admin.createUser({
        email: resolvedEmail,
        password: resolvedPassword,
        email_confirm: true,
      })

    if (createError || !authData.user) {
      return NextResponse.json(
        { error: createError?.message ?? 'Failed to create auth user' },
        { status: 400 }
      )
    }

    const authUserId = authData.user.id

    // 2a. If called from new Create Student flow — insert users row
    if (!studentId && name) {
      const { error: insertError } = await service.from('users').insert({
        auth_user_id: authUserId,
        name: name.trim(),
        email: resolvedEmail,
        phone: phone?.trim() || null,
        login_id: loginId?.trim() || null,
        role: 'student',
        is_active: true,
        force_password_reset: true,
        address: address?.trim() || null,
        parent_name: parentName?.trim() || null,
        parent_phone: parentPhone?.trim() || null,
        dob: dob || null,
        gender: gender || null,
      })

      if (insertError) {
        // Rollback: delete the auth user we just created
        await service.auth.admin.deleteUser(authUserId)
        return NextResponse.json(
          { error: insertError.message },
          { status: 500 }
        )
      }

      // 2b. Enroll in batch if provided
      if (batchId) {
        const { data: newUser } = await service
          .from('users')
          .select('id')
          .eq('auth_user_id', authUserId)
          .single()

        if (newUser?.id) {
          await service.from('student_batch_enrollments').insert({
            student_id: newUser.id,
            batch_id: batchId,
            enrolled_at: new Date().toISOString(),
          })
        }
      }
    }

    // 2c. Legacy flow: link auth user to existing students row
    if (studentId) {
      await service
        .from('students')
        .update({
          auth_user_id: authUserId,
          login_email: resolvedEmail,
          must_change_password: true,
          is_login_enabled: true,
          account_status: 'ACTIVE',
        })
        .eq('id', studentId)
    }

    return NextResponse.json({ success: true, authUserId })
  } catch (err: any) {
    console.error('[create-student-auth]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}