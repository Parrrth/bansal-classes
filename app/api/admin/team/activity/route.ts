// GET /api/admin/team/activity — last 100 admin-related events of the caller's own institute
import { NextResponse } from 'next/server'
import { requirePermission } from '@/lib/requireAdmin'
import { createServiceClient } from '@/lib/supabase/server'

const ADMIN_ACTIONS = [
  'admin_created', 'admin_suspended', 'admin_reactivated', 'admin_deleted', 'admin_password_reset',
  'admin_role_changed', 'permissions_changed', 'role_changed', 'cms_publish', 'institute_setup',
  'institute_deactivated', 'institute_reactivated', 'institute_deleted',
]

export async function GET() {
  const { admin, error, status } = await requirePermission('can_view_audit_logs')
  if (!admin) return NextResponse.json({ error }, { status })

  const { data, error: dbError } = await createServiceClient()
    .from('audit_logs')
    .select('id, action_type, target_label, actor_admin_id, metadata, created_at')
    .eq('tenant_id', admin.tenant_id)
    .in('action_type', ADMIN_ACTIONS)
    .order('created_at', { ascending: false })
    .limit(100)
  if (dbError) return NextResponse.json({ error: dbError.message }, { status: 500 })
  return NextResponse.json(data)
}
