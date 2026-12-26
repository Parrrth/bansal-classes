// PUT /api/admin/receipt-settings — receipt wording and layout for the admin's institute.
import { NextRequest, NextResponse } from 'next/server'
import { requirePermission } from '@/lib/requireAdmin'
import { createServiceClient } from '@/lib/supabase/server'
import { appendAuditLog } from '@/lib/auditLog'
import { parseReceiptSettings } from '@/lib/receipt'
import { isMissingColumn, MIGRATION_HINT } from '@/lib/studentFees'

export async function PUT(req: NextRequest) {
  const { admin, error: authError, status: authStatus } = await requirePermission('can_edit_branding', req)
  if (!admin) return NextResponse.json({ error: authError }, { status: authStatus })
  if (!admin.tenant_id) return NextResponse.json({ error: 'This account is not assigned to an institute.' }, { status: 400 })

  const settings = parseReceiptSettings(await req.json().catch(() => null))
  const { error } = await createServiceClient()
    .from('tenant_settings')
    .update({ receipt_settings: settings, updated_at: new Date().toISOString() })
    .eq('id', admin.tenant_id)
  if (error) return NextResponse.json({ error: isMissingColumn(error) ? MIGRATION_HINT : error.message }, { status: 500 })

  await appendAuditLog({
    tenant_id: admin.tenant_id, actor_admin_id: admin.id, action_type: 'branding_updated',
    target_type: 'tenant_settings', target_id: admin.tenant_id, target_label: 'Fee receipt format',
  })
  return NextResponse.json({ settings })
}
