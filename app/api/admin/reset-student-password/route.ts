import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { requirePermission } from '@/lib/requireAdmin'
import { dbId, validationMessage } from '@/lib/validation'
import { appendAuditLog } from '@/lib/auditLog'
import { z } from 'zod'

const ResetPayloadSchema = z.object({
  studentId: dbId('Valid student ID required'),
  newPassword: z.string().trim().min(6, 'Password must be at least 6 characters'),
});

export async function POST(req: NextRequest) {
  try {
    const { admin: adminRow, error: authError, status: authStatus } = await requirePermission('can_reset_student_passwords')
    if (!adminRow) return NextResponse.json({ error: authError }, { status: authStatus })

    const parsedResult = ResetPayloadSchema.safeParse(await req.json())
    if (!parsedResult.success) {
      return NextResponse.json({ error: validationMessage(parsedResult.error) }, { status: 400 })
    }

    const { newPassword: password, studentId } = parsedResult.data
    const service = createServiceClient()

    // The account always comes from the student's own record. Accepting an auth id
    // from the browser would let any admin reset any account, superadmin included.
    const { data: studentRow } = await service
      .from('students')
      .select('auth_user_id, name')
      .eq('id', studentId)
      .eq('tenant_id', adminRow.tenant_id)
      .maybeSingle()
    if (!studentRow) return NextResponse.json({ error: 'Student not found.' }, { status: 404 })

    const resolvedAuthId = studentRow.auth_user_id
    const targetStudentName = studentRow.name ?? 'Unknown Student'
    if (!resolvedAuthId) return NextResponse.json({ error: 'This student has no login yet. Create one first.' }, { status: 400 })

    // Accounts can be linked by pasting an id, so make sure it is not an admin's
    const { data: adminAccount } = await service
      .from('admins').select('id').eq('auth_user_id', resolvedAuthId).maybeSingle()
    if (adminAccount) {
      return NextResponse.json({ error: 'This student is linked to an admin account. Remove the link and create a student login.' }, { status: 409 })
    }

    const { error: resetError } = await service.auth.admin.updateUserById(resolvedAuthId, { password })
    if (resetError) return NextResponse.json({ error: resetError.message }, { status: 400 })

    await service
      .from('students')
      .update({ must_change_password: true })
      .eq('id', studentId)
      .eq('tenant_id', adminRow.tenant_id)

    await appendAuditLog({
      tenant_id: adminRow.tenant_id,
      actor_admin_id: adminRow.id,
      action_type: 'student_password_reset',
      target_type: 'student',
      target_id: studentId,
      target_label: targetStudentName,
      metadata: { action: 'admin_forced_reset' },
      ip_address: req.headers.get('x-forwarded-for') ?? req.headers.get('x-real-ip') ?? undefined,
      user_agent: req.headers.get('user-agent') ?? undefined,
    });

    return NextResponse.json({ success: true })
  } catch (err: any) {
    console.error('[reset-student-password]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}