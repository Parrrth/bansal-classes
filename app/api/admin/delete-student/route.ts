// app/api/admin/delete-student/route.ts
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
      .select('id')
      .eq('auth_user_id', user.id)
      .maybeSingle()
    if (!adminRow)
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    const { userId } = await req.json()
    if (!userId)
      return NextResponse.json({ error: 'userId is required' }, { status: 400 })

    const service = createServiceClient()

    // Get auth_user_id before deleting
    const { data: userRow } = await service
      .from('users')
      .select('auth_user_id')
      .eq('id', userId)
      .single()

    // Delete related data first (cascade-safe order)
    await service.from('student_batch_enrollments').delete().eq('student_id', userId)
    await service.from('fee_installments').delete().eq('student_id', userId)
    await service.from('attendance_records').delete().eq('student_id', userId)
    await service.from('exam_results').delete().eq('student_id', userId)

    const { error: deleteUserError } = await service
      .from('users')
      .delete()
      .eq('id', userId)

    if (deleteUserError)
      return NextResponse.json({ error: deleteUserError.message }, { status: 500 })

    // Delete auth user (non-fatal)
    if (userRow?.auth_user_id) {
      await service.auth.admin.deleteUser(userRow.auth_user_id)
    }

    return NextResponse.json({ success: true })
  } catch (err: any) {
    console.error('[delete-student]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
