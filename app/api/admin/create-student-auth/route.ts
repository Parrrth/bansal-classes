import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { requirePermission } from '@/lib/requireAdmin'
import { createStudentLogin } from '@/lib/studentLogin'
import { dbId, loginEmail, validationMessage } from '@/lib/validation'
import { appendAuditLog } from '@/lib/auditLog'
import { z } from 'zod'

const AuthPayloadSchema = z.object({
  studentId: dbId('Valid student ID required'),
  email: loginEmail(),
  tempPassword: z.string().trim().optional(),
  password: z.string().trim().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const { admin: adminRow, error: authError, status: authStatus } = await requirePermission('can_manage_students')
    if (!adminRow) return NextResponse.json({ error: authError }, { status: authStatus })

    const parsedResult = AuthPayloadSchema.safeParse(await req.json())
    if (!parsedResult.success) {
      return NextResponse.json({ error: validationMessage(parsedResult.error) }, { status: 400 })
    }

    const { studentId, email: resolvedEmail, tempPassword, password } = parsedResult.data
    const service = createServiceClient()

    const { data: studentRow } = await service
      .from('students')
      .select('student_code, name, tenant_id, auth_user_id')
      .eq('id', studentId)
      .eq('tenant_id', adminRow.tenant_id)
      .maybeSingle()

    if (!studentRow) return NextResponse.json({ error: 'Student not found.' }, { status: 404 })
    if (studentRow.auth_user_id) {
      return NextResponse.json({ error: 'This student already has a login. Use Reset Password instead.' }, { status: 409 })
    }

    const resolvedPassword = tempPassword || password || studentRow.student_code || ''
    if (resolvedPassword.length < 6) {
      return NextResponse.json({ error: 'Password must be at least 6 characters' }, { status: 400 })
    }

    const { authUserId, error: loginError } = await createStudentLogin(service, {
      studentId, tenantId: studentRow.tenant_id, email: resolvedEmail, password: resolvedPassword,
    })
    if (loginError) return NextResponse.json({ error: loginError }, { status: 400 })

    await appendAuditLog({
      tenant_id: adminRow.tenant_id,
      actor_admin_id: adminRow.id,
      action_type: 'student_updated',
      target_type: 'student',
      target_id: studentId,
      target_label: studentRow.name || 'Unknown',
      metadata: { action: 'auth_linked', email: resolvedEmail },
      ip_address: req.headers.get('x-forwarded-for') ?? req.headers.get('x-real-ip') ?? undefined,
      user_agent: req.headers.get('user-agent') ?? undefined,
    });

    return NextResponse.json({ success: true, authUserId })
  } catch (err: any) {
    console.error('[create-student-auth]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}