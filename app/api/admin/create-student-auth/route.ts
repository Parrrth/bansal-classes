import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { hasPermission, AdminRole } from '@/lib/rbac'
import { appendAuditLog } from '@/lib/auditLog'
import { z } from 'zod'

const AuthPayloadSchema = z.object({
  studentId: z.string().uuid("Valid Student ID required"),
  email: z.string().email("Valid email required").transform(e => e.trim().toLowerCase()),
  tempPassword: z.string().trim().optional(),
  password: z.string().trim().optional()
});

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { data: adminRow } = await supabase
      .from('admins')
      .select('id, tenant_id, role, permissions')
      .eq('auth_user_id', user.id)
      .maybeSingle()
      
    if (!adminRow) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    const isAllowed = hasPermission(adminRow.role as AdminRole, 'can_manage_students', adminRow.permissions || {});
    if (!isAllowed) {
      return NextResponse.json({ error: 'Forbidden: Insufficient permissions.' }, { status: 403 });
    }

    const rawBody = await req.json()
    const parsedResult = AuthPayloadSchema.safeParse(rawBody)
    
    if (!parsedResult.success) {
      return NextResponse.json({ error: 'Validation failed', details: parsedResult.error.flatten() }, { status: 400 })
    }

    const { studentId, email: resolvedEmail, tempPassword, password } = parsedResult.data
    const service = createServiceClient()

    const { data: studentRow } = await service
      .from('students')
      .select('student_code, name')
      .eq('id', studentId)
      .eq('tenant_id', adminRow.tenant_id)
      .single()

    const resolvedPassword = tempPassword || password || studentRow?.student_code || ''

    if (resolvedPassword.length < 6) {
      return NextResponse.json({ error: 'Password must be at least 6 characters' }, { status: 400 })
    }

    const { data: authData, error: createError } = await service.auth.admin.createUser({
        email: resolvedEmail,
        password: resolvedPassword,
        email_confirm: true,
      })

    if (createError || !authData.user) {
      return NextResponse.json({ error: createError?.message ?? 'Failed to create auth user' }, { status: 400 })
    }

    const authUserId = authData.user.id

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
      await service.auth.admin.deleteUser(authUserId)
      return NextResponse.json({ error: updateError.message }, { status: 500 })
    }

    if (studentRow?.student_code) {
      await service.auth.admin.updateUserById(authUserId, { password: studentRow.student_code })
    }

    await appendAuditLog({
      tenant_id: adminRow.tenant_id,
      actor_admin_id: adminRow.id,
      action_type: 'student_updated',
      target_type: 'student',
      target_id: studentId,
      target_label: studentRow?.name || 'Unknown',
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