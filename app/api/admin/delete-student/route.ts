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

    const { studentId } = await req.json()
    if (!studentId)
      return NextResponse.json({ error: 'studentId is required' }, { status: 400 })

    const service = createServiceClient()

    // Get auth_user_id from students table before deleting
    const { data: studentRow } = await service
      .from('students')
      .select('auth_user_id')
      .eq('id', studentId)
      .single()

    // Cascade-safe: delete related records first
    // Note: attendance has ON DELETE CASCADE via student_id FK
    // Note: marks has ON DELETE CASCADE via student_id FK
    // Note: batch_id is a column on students — no join table to clean
    await service.from('attendance').delete().eq('student_id', studentId)
    await service.from('marks').delete().eq('student_id', studentId)
    await service.from('fee_installments').delete().eq('student_id', studentId)

    const { error: deleteStudentError } = await service
      .from('students')
      .delete()
      .eq('id', studentId)

    if (deleteStudentError)
      return NextResponse.json({ error: deleteStudentError.message }, { status: 500 })

    // Delete from auth.users (non-fatal if already gone)
    if (studentRow?.auth_user_id) {
      await service.auth.admin.deleteUser(studentRow.auth_user_id)
    }

    return NextResponse.json({ success: true })
  } catch (err: any) {
    console.error('[delete-student]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
