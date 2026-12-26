// app/api/admin/cms/[pageId]/rollback/route.ts
// POST /api/admin/cms/:pageId/rollback
// Body: { targetVersionId: string }
// Creates a new published version that is a copy of the target, sets it as current.
// Returns { version, blocks } so the editor can update its local block state
// immediately without a separate refetch.

import { NextRequest, NextResponse } from 'next/server'
import { requirePermission } from '@/lib/requireAdmin'
import { rollbackToVersion } from '@/lib/cms/cmsData'
import { appendAuditLog } from '@/lib/auditLog'
import { getAdminTenantId } from '@/lib/tenantHelper'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ pageId: string }> }
) {
  const { pageId } = await params

  const { admin, error } = await requirePermission('can_publish_cms')
  if (error || !admin) {
    return NextResponse.json({ error: error ?? 'Unauthorized' }, { status: 403 })
  }

  try {
    const { targetVersionId } = await req.json() as { targetVersionId: string }
    if (!targetVersionId) {
      return NextResponse.json({ error: 'targetVersionId is required' }, { status: 400 })
    }

    const tenantId = await getAdminTenantId(admin)

    const version = await rollbackToVersion({
      pageId,
      tenantId,
      targetVersionId,
      adminId: admin.id,
    })

    await appendAuditLog({
      tenant_id:      tenantId,
      actor_admin_id: admin.id,
      action_type:    'cms_rollback',
      target_type:    'cms_page',
      target_id:      pageId,
      target_label:   `Rolled back to target ${targetVersionId}`,
      metadata:       { new_version_id: version.id, target_version_id: targetVersionId },
    })

    return NextResponse.json({
      version,
      blocks: version.content_json,
    })
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : 'Rollback failed' },
      { status: 500 }
    )
  }
}
