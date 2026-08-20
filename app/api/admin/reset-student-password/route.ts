// app/api/admin/reset-student-password/route.ts
// Resets a student's login password and forces them to change it on next login.
// studentId  -> looks up auth_user_id from students table
// authUserId -> directly passed auth UUID (fastest path)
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
    const { newPassword, authUserId, studentId } = body

    const password = newPassword?.trim()
    if (!password || password.length < 6)
      return NextResponse.json({ error: 'Password must be at least 6 characters' }, { status: 400 })

    const service = createServiceClient()

    // Resolve auth UUID — prefer explicitly passed authUserId
    let resolvedAuthId: string | null = authUserId?.trim() || null

    if (!resolvedAuthId && studentId) {
      const { data: studentRow } = await service
        .from('students')
        .select('auth_user_id')
        .eq('id', studentId)
        .eq('tenant_id', adminRow.tenant_id)
        .single()
      resolvedAuthId = studentRow?.auth_user_id ?? null
    }

    if (!resolvedAuthId)
      return NextResponse.json({ error: 'Could not find auth user ID for this account' }, { status: 400 })

    const { error: resetError } = await service.auth.admin.updateUserById(
      resolvedAuthId,
      { password }
    )

    if (resetError)
      return NextResponse.json({ error: resetError.message }, { status: 400 })

    // Mark must-change-password on students — scoped to tenant
    if (studentId) {
      await service
        .from('students')
        .update({ must_change_password: true })
        .eq('id', studentId)
        .eq('tenant_id', adminRow.tenant_id)
    }

    return NextResponse.json({ success: true })
  } catch (err: any) {
    console.error('[reset-student-password]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
