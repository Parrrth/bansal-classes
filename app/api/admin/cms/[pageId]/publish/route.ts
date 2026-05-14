// app/api/admin/cms/[pageId]/publish/route.ts
// POST /api/admin/cms/:pageId/publish
// Body: { blocks: CmsBlock[], changeSummary?: string, seoTitle?: string, seoDescription?: string }
// Creates a published version snapshot and updates current_version_id on the page.

import { NextRequest, NextResponse } from 'next/server'
import { requireRole } from '@/lib/requireAdmin'
import { publishPage, pruneOldVersions } from '@/lib/cms/cmsData'
import { appendAuditLog } from '@/lib/auditLog'
import { getAdminTenantId } from '@/lib/tenantHelper'
import type { CmsBlock } from '@/lib/cms/blockTypes'

export async function POST(
  req: NextRequest,
  { params }: { params: { pageId: string } }
) {
  const { admin, error } = await requireRole('content_admin')
  if (error || !admin) return NextResponse.json({ error: error ?? 'Unauthorized' }, { status: 403 })

  try {
    const body = await req.json() as {
      blocks: CmsBlock[]
      changeSummary?: string
      seoTitle?: string
      seoDescription?: string
    }
    if (!Array.isArray(body.blocks)) {
      return NextResponse.json({ error: 'blocks must be an array' }, { status: 400 })
    }

    const tenantId = await getAdminTenantId(admin)

    const version = await publishPage({
      pageId:         params.pageId,
      tenantId,
      blocks:         body.blocks,
      adminId:        admin.id,
      changeSummary:  body.changeSummary,
      seoTitle:       body.seoTitle,
      seoDescription: body.seoDescription,
    })

    // Prune old versions asynchronously (keep last 15)
    pruneOldVersions(params.pageId, 15).catch(console.error)

    // FIX: tenant_id is required by AppendAuditLogInput — was missing before
    await appendAuditLog({
      tenant_id:      tenantId,
      actor_admin_id: admin.id,
      action_type:    'cms_publish',
      target_type:    'cms_page',
      target_id:      params.pageId,
      target_label:   `Published page ${params.pageId} (v${version.version_number})`,
      metadata:       { version_id: version.id, change_summary: body.changeSummary },
    })

    return NextResponse.json({ version })
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : 'Publish failed' },
      { status: 500 }
    )
  }
}
