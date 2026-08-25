import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { hasPermission, AdminRole } from '@/lib/rbac'
import { appendAuditLog } from '@/lib/auditLog'
import { z } from 'zod'

const ResetPayloadSchema = z.object({
  studentId: z.string().uuid("Valid Student ID required").optional(),
  authUserId: z.string().uuid("Valid Auth ID required").optional(),
  newPassword: z.string().min(6, "Password must be at least 6 characters").trim()
}).refine(data => data.studentId || data.authUserId, {
  message: "Either studentId or authUserId must be provided"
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

    const isAllowed = hasPermission(adminRow.role as AdminRole, 'can_reset_student_passwords', adminRow.permissions || {});
    if (!isAllowed) {
      return NextResponse.json({ error: 'Forbidden: Insufficient permissions.' }, { status: 403 });
    }

    const rawBody = await req.json()
    const parsedResult = ResetPayloadSchema.safeParse(rawBody)

    if (!parsedResult.success) {
      return NextResponse.json({ error: 'Validation failed', details: parsedResult.error.flatten() }, { status: 400 })
    }

    const { newPassword: password, authUserId, studentId } = parsedResult.data
    const service = createServiceClient()

    let resolvedAuthId: string | null = authUserId || null
    let targetStudentName = 'Unknown Student'

    if (!resolvedAuthId && studentId) {
      const { data: studentRow } = await service
        .from('students')
        .select('auth_user_id, name')
        .eq('id', studentId)
        .eq('tenant_id', adminRow.tenant_id)
        .single()
      resolvedAuthId = studentRow?.auth_user_id ?? null
      targetStudentName = studentRow?.name ?? 'Unknown Student'
    }

    if (!resolvedAuthId) return NextResponse.json({ error: 'Could not find auth user ID' }, { status: 400 })

    const { error: resetError } = await service.auth.admin.updateUserById(resolvedAuthId, { password })
    if (resetError) return NextResponse.json({ error: resetError.message }, { status: 400 })

    if (studentId) {
      await service
        .from('students')
        .update({ must_change_password: true })
        .eq('id', studentId)
        .eq('tenant_id', adminRow.tenant_id)
    }

    await appendAuditLog({
      tenant_id: adminRow.tenant_id,
      actor_admin_id: adminRow.id,
      action_type: 'student_password_reset',
      target_type: 'student',
      target_id: studentId || resolvedAuthId,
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