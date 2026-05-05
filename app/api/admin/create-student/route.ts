// app/api/admin/create-student/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { data: caller } = await supabase
      .from('users').select('role').eq('auth_user_id', user.id).single()
    if (caller?.role !== 'admin')
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    const { name, email, phone, batchId, tempPassword, loginId,
            address, parentName, parentPhone } = await req.json()

    if (!name || !email || !tempPassword)
      return NextResponse.json({ error: 'Name, email and password are required.' }, { status: 400 })

    const service = createServiceClient()

    // 1) Create Supabase Auth user
    const { data: authData, error: authError } = await service.auth.admin.createUser({
      email,
      password: tempPassword,
      email_confirm: true,
    })
    if (authError)
      return NextResponse.json({ error: authError.message }, { status: 400 })

    const authUserId = authData.user.id
    const finalLoginId = loginId?.trim() || `STU${Date.now().toString().slice(-6)}`

    // 2) Insert public.users row
    const { data: newUser, error: userError } = await service
      .from('users')
      .insert({
        auth_user_id: authUserId,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone?.trim() || null,
        role: 'student',
        login_id: finalLoginId,
        address: address?.trim() || null,
        parent_name: parentName?.trim() || null,
        parent_phone: parentPhone?.trim() || null,
        is_temp_password: true,
        force_password_reset: true,
      })
      .select('id')
      .single()

    if (userError) {
      await service.auth.admin.deleteUser(authUserId) // rollback
      return NextResponse.json({ error: userError.message }, { status: 400 })
    }

    // 3) Enroll in batch if selected
    if (batchId) {
      await service.from('batch_enrollments').insert({
        student_id: newUser.id,
        batch_id: batchId,
        enrolled_at: new Date().toISOString(),
      })
    }

    return NextResponse.json({ success: true, userId: newUser.id, loginId: finalLoginId })
  } catch (err: any) {
    return NextResponse.json({ error: err.message ?? 'Server error' }, { status: 500 })
  }
}