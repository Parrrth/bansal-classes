// app/api/admin/cms/[pageId]/rollback/route.ts
// POST /api/admin/cms/:pageId/rollback
// Body: { targetVersionId: string }
// Creates a new published version that is a copy of the target, and sets it as current.

import { NextRequest, NextResponse } from 'next/server'
import { requireRole } from '@/lib/requireAdmin'
import { rollbackToVersion } from '@/lib/cms/cmsData'
import { appendAuditLog } from '@/lib/auditLog'
import { getAdminTenantId } from '@/lib/tenantHelper'

export async function POST(
  req: NextRequest,
  { params }: { params: { pageId: string } }
) {
  // Rollback requires at least content_admin
  const { admin, error } = await requireRole('content_admin')
  if (error || !admin) return NextResponse.json({ error: error ?? 'Unauthorized' }, { status: 403 })

  try {
    const { targetVersionId } = await req.json() as { targetVersionId: string }
    if (!targetVersionId) return NextResponse.json({ error: 'targetVersionId is required' }, { status: 400 })

    // FIX: call getAdminTenantId only once — was being called twice before (the first
    // result was discarded with `void tenantId` and then called again inside rollbackToVersion).
    const tenantId = await getAdminTenantId(admin)

    const version = await rollbackToVersion({
      pageId:          params.pageId,
      tenantId,
      targetVersionId,
      adminId:         admin.id,
    })

    await appendAuditLog({
      actor_admin_id: admin.id,
      action_type:    'cms_rollback',
      target_type:    'cms_page',
      target_id:      params.pageId,
      target_label:   `Rolled back to target ${targetVersionId}`,
      metadata:       { new_version_id: version.id, target_version_id: targetVersionId },
    })

    return NextResponse.json({ version })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Rollback failed' }, { status: 500 })
  }
}
