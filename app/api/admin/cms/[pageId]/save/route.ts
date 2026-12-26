// app/api/admin/cms/[pageId]/save/route.ts
// POST /api/admin/cms/:pageId/save
// Body: { blocks: CmsBlock[], changeSummary?: string }
// Creates a new draft version. Does NOT publish.

import { NextRequest, NextResponse } from 'next/server'
import { requirePermission } from '@/lib/requireAdmin'
import { saveDraft } from '@/lib/cms/cmsData'
import { getAdminTenantId } from '@/lib/tenantHelper'
import type { CmsBlock } from '@/lib/cms/blockTypes'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ pageId: string }> }
) {
  const { pageId } = await params

  const { admin, error } = await requirePermission('can_edit_cms')
  if (error || !admin) return NextResponse.json({ error: error ?? 'Unauthorized' }, { status: 403 })

  try {
    const body = await req.json() as { blocks: CmsBlock[]; changeSummary?: string }
    if (!Array.isArray(body.blocks)) return NextResponse.json({ error: 'blocks must be an array' }, { status: 400 })

    const tenantId = await getAdminTenantId(admin)
    const version = await saveDraft({
      pageId,
      tenantId,
      blocks:        body.blocks,
      adminId:       admin.id,
      changeSummary: body.changeSummary,
    })
    return NextResponse.json({ version })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Save failed' }, { status: 500 })
  }
}
