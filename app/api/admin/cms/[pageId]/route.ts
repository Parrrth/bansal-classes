// app/api/admin/cms/[pageId]/route.ts
// GET /api/admin/cms/:pageId          — returns page + its newest version, draft or published
// GET /api/admin/cms/:pageId?versions=true — also returns version history list
// DELETE /api/admin/cms/:pageId       — permanently deletes a page

import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { requirePermission, requireRole } from '@/lib/requireAdmin'
import { appendAuditLog } from '@/lib/auditLog'
import { deleteCmsPage, getCmsPage, getPageVersions, getVersionContent } from '@/lib/cms/cmsData'
import { getAdminTenantId } from '@/lib/tenantHelper'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ pageId: string }> }
) {
  const { pageId } = await params

  const { admin, error } = await requireRole('read_only')
  if (error || !admin) return NextResponse.json({ error: error ?? 'Unauthorized' }, { status: 403 })

  try {
    const tenantId = await getAdminTenantId(admin)
    const page = await getCmsPage(tenantId, pageId)
    if (!page) return NextResponse.json({ error: 'Page not found' }, { status: 404 })

    const includeVersions = req.nextUrl.searchParams.get('versions') === 'true'
    const versions = includeVersions ? await getPageVersions(pageId) : undefined

    return NextResponse.json({
      page,
      // The newest version, so a saved draft is still there when the editor is opened again
      version: await getVersionContent(tenantId, pageId),
      ...(versions !== undefined ? { versions } : {}),
    })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Server error' }, { status: 500 })
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ pageId: string }> }
) {
  // Deleting takes a page off the public site, so it needs the publish permission
  const { admin, error: authError, status: authStatus } = await requirePermission('can_publish_cms')
  if (!admin) return NextResponse.json({ error: authError }, { status: authStatus })

  try {
    const { pageId } = await params
    const tenantId = await getAdminTenantId(admin)
    const page = await deleteCmsPage(tenantId, pageId)
    if (!page) return NextResponse.json({ error: 'Page not found' }, { status: 404 })

    revalidatePath(page.slug)
    revalidatePath('/api/public/cms-nav-slugs')
    await appendAuditLog({
      tenant_id: tenantId, actor_admin_id: admin.id, action_type: 'cms_page_deleted',
      target_type: 'cms_page', target_id: pageId, target_label: page.title, metadata: { slug: page.slug },
    })
    return NextResponse.json({ success: true })
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Failed to delete page'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
