// app/api/admin/cms/[pageId]/rollback/route.ts
// POST /api/admin/cms/:pageId/rollback
// Body: { targetVersionId: string }
// Creates a new published version that is a copy of the target, sets it as current.
// Returns { version, blocks } so the editor can update its local block state
// immediately without a separate refetch.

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
      pageId:          params.pageId,
      tenantId,
      targetVersionId,
      adminId:         admin.id,
    })

    // FIX: tenant_id is required by AppendAuditLogInput — was missing before
    await appendAuditLog({
      tenant_id:      tenantId,
      actor_admin_id: admin.id,
      action_type:    'cms_rollback',
      target_type:    'cms_page',
      target_id:      params.pageId,
      target_label:   `Rolled back to target ${targetVersionId}`,
      metadata:       { new_version_id: version.id, target_version_id: targetVersionId },
    })

    // Return both the version metadata AND the blocks array so the editor
    // can immediately call setBlocks(blocks) without an extra round-trip.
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
