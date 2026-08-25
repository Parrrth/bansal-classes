// app/api/admin/cms/[pageId]/publish/route.ts
// POST /api/admin/cms/:pageId/publish
// Body: { blocks: CmsBlock[], changeSummary?: string, seoTitle?: string, seoDescription?: string, tenant_id?: string }
// Creates a published version snapshot and updates current_version_id on the page.

import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/requireAdmin'
import { publishPage, pruneOldVersions } from '@/lib/cms/cmsData'
import { appendAuditLog } from '@/lib/auditLog'
import { getAdminTenantId } from '@/lib/tenantHelper'
import { hasPermission, AdminRole } from '@/lib/rbac'
import type { CmsBlock } from '@/lib/cms/blockTypes'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ pageId: string }> }
) {
  try {
    const { pageId } = await params
    
    // 1. Authenticate Request
    const { admin, error } = await requireAdmin(req as any)
    if (error || !admin) {
      return NextResponse.json({ error: error ?? 'Unauthorized' }, { status: 401 })
    }

    // 2. Strict RBAC Enforcement via Exact Permission Key
    const isAllowed = hasPermission(admin.role as AdminRole, 'can_publish_cms', admin.permissions || {})
    if (!isAllowed) {
      return NextResponse.json({ error: 'Forbidden: Insufficient permissions to publish CMS pages.' }, { status: 403 })
    }

    const body = await req.json() as {
      blocks: CmsBlock[]
      changeSummary?: string
      seoTitle?: string
      seoDescription?: string
      tenant_id?: string
    }

    if (!Array.isArray(body.blocks)) {
      return NextResponse.json({ error: 'Invalid payload: blocks must be an array' }, { status: 400 })
    }

    // 3. Superadmin Tenant Resolution Support
    const requestedTenant = typeof body.tenant_id === 'string' ? body.tenant_id.trim() : undefined
    const tenantId = await getAdminTenantId(admin, requestedTenant)

    // Ensure safe text parsing
    const safeSummary = typeof body.changeSummary === 'string' ? body.changeSummary.trim() : 'Published via CMS interface'

    // 4. Await Primary Transaction
    const version = await publishPage({
      pageId,
      tenantId,
      blocks:         body.blocks,
      adminId:        admin.id,
      changeSummary:  safeSummary,
      seoTitle:       typeof body.seoTitle === 'string' ? body.seoTitle.trim() : undefined,
      seoDescription: typeof body.seoDescription === 'string' ? body.seoDescription.trim() : undefined,
    })

    // 5. Background Cleanup (Catch prevents unhandled promise rejections from crashing process)
    pruneOldVersions(pageId, 15).catch((err) => console.error('[CMS Prune Error]', err))

    // 6. Immutable System Audit Trail (with network footprint)
    await appendAuditLog({
      tenant_id:      tenantId,
      actor_admin_id: admin.id,
      action_type:    'cms_publish',
      target_type:    'cms_page',
      target_id:      pageId,
      target_label:   `Published page ${pageId} (v${version.version_number})`,
      metadata:       { version_id: version.id, change_summary: safeSummary },
      ip_address:     req.headers.get('x-forwarded-for') ?? req.headers.get('x-real-ip') ?? undefined,
      user_agent:     req.headers.get('user-agent') ?? undefined,
    })

    return NextResponse.json({ version })
  } catch (e) {
    console.error('[CMS Publish Error]', e)
    return NextResponse.json(
      { error: e instanceof Error ? e.message : 'Publish failed due to unexpected server error' },
      { status: 500 }
    )
  }
}