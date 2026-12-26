// app/api/admin/delete-student/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { appendAuditLog } from '@/lib/auditLog'
import { requirePermission } from '@/lib/requireAdmin'

export async function POST(req: NextRequest) {
  try {
    const { admin: adminRow, error: authError, status: authStatus } = await requirePermission('can_manage_students')
    if (!adminRow) return NextResponse.json({ error: authError }, { status: authStatus })

    const { studentId } = await req.json()
    if (!studentId)
      return NextResponse.json({ error: 'studentId is required' }, { status: 400 })

    const service = createServiceClient()

    // Get student details before deletion for audit record — scoped to tenant
    const { data: studentRow } = await service
      .from('students')
      .select('auth_user_id, name, student_code')
      .eq('id', studentId)
      .eq('tenant_id', adminRow.tenant_id)
      .single()

    if (!studentRow)
      return NextResponse.json({ error: 'Student not found' }, { status: 404 })

    // Cascade-safe: delete related records first — scoped to tenant to prevent
    // cross-tenant data loss if a student_id collides across tenants
    await service.from('attendance').delete().eq('student_id', studentId).eq('tenant_id', adminRow.tenant_id)
    await service.from('marks').delete().eq('student_id', studentId).eq('tenant_id', adminRow.tenant_id)
    // Payment logs, concessions, grievances and read receipts all point at the
    // student or their installments, and would otherwise block the deletion.
    const { data: fees } = await service
      .from('fee_installments').select('id').eq('student_id', studentId).eq('tenant_id', adminRow.tenant_id)
    if (fees?.length) await service.from('fee_payment_logs').delete().in('fee_installment_id', fees.map(f => f.id))
    await service.from('fee_concessions').delete().eq('student_id', studentId).eq('tenant_id', adminRow.tenant_id)
    await service.from('grievances').delete().eq('student_id', studentId).eq('tenant_id', adminRow.tenant_id)
    await service.from('announcement_reads').delete().eq('student_id', studentId)
    await service.from('fee_installments').delete().eq('student_id', studentId).eq('tenant_id', adminRow.tenant_id)

    const { error: deleteStudentError } = await service
      .from('students')
      .delete()
      .eq('id', studentId)
      .eq('tenant_id', adminRow.tenant_id)

    if (deleteStudentError)
      return NextResponse.json({ error: deleteStudentError.message }, { status: 500 })

    // Delete from auth.users (non-fatal if already gone)
    // Never when the record was linked to an admin's account by mistake.
    const { data: adminAccount } = studentRow.auth_user_id
      ? await service.from('admins').select('id').eq('auth_user_id', studentRow.auth_user_id).maybeSingle()
      : { data: null }
    if (studentRow.auth_user_id && !adminAccount) {
      await service.auth.admin.deleteUser(studentRow.auth_user_id)
    }

    // ── Audit log ───────────────────────────────────────────
    void appendAuditLog({
      tenant_id:      adminRow.tenant_id,
      actor_admin_id: adminRow.id,
      action_type:    'student_deleted',
      target_type:    'student',
      target_id:      studentId,
      target_label:   studentRow?.name ?? studentId,
      metadata: {
        student_code:    studentRow?.student_code ?? null,
        had_auth_login:  !!studentRow?.auth_user_id,
      },
      ip_address: req.headers.get('x-forwarded-for') ?? req.headers.get('x-real-ip') ?? undefined,
      user_agent: req.headers.get('user-agent') ?? undefined,
    })

    return NextResponse.json({ success: true })
  } catch (err: any) {
    console.error('[delete-student]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
