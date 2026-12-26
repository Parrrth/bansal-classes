// app/api/admin/announcements/route.ts
// GET  — list the institute's notices (the `announcements` table students read).
// POST — create a notice.
// Emergency banners are a separate feature: /api/admin/urgent-announcements.
import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { requireAdmin, requirePermission } from '@/lib/requireAdmin'
import { getAdminTenantId } from '@/lib/tenantHelper'
import { appendAuditLog } from '@/lib/auditLog'
import { parseAnnouncement, batchBelongsToTenant } from '@/lib/announcements'

export async function GET() {
  const { admin, error: authError } = await requireAdmin()
  if (authError || !admin)
    return NextResponse.json({ error: authError ?? 'Unauthorized' }, { status: 401 })

  try {
    const tenantId = await getAdminTenantId(admin)
    const { data, error } = await createServiceClient()
      .from('announcements')
      .select('id, title, body, target_role, target_batch_id, is_pinned, is_draft, expires_at, created_at, batches(name)')
      .eq('tenant_id', tenantId)
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false })

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ announcements: data ?? [] })
  } catch (err) {
    console.error('[announcements GET]', err)
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Internal server error' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  const { admin, error: authError, status: authStatus } = await requirePermission('can_manage_announcements', req)
  if (!admin) return NextResponse.json({ error: authError }, { status: authStatus })

  try {
    const { values, error: invalid } = parseAnnouncement(await req.json().catch(() => null))
    if (invalid || !values) return NextResponse.json({ error: invalid }, { status: 400 })
    if (!values.title || !values.body)
      return NextResponse.json({ error: 'Title and message are required.' }, { status: 400 })

    const tenantId = await getAdminTenantId(admin)
    const service = createServiceClient()

    if (values.target_batch_id && !(await batchBelongsToTenant(service, values.target_batch_id, tenantId)))
      return NextResponse.json({ error: 'Batch not found.' }, { status: 400 })

    const { data: created, error } = await service
      .from('announcements')
      .insert({ ...values, created_by: admin.id, tenant_id: tenantId })
      .select('id')
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    await appendAuditLog({
      tenant_id:      tenantId,
      actor_admin_id: admin.id,
      action_type:    'announcement_created',
      target_type:    'announcement',
      target_id:      created.id,
      target_label:   values.title,
      metadata:       { target_batch_id: values.target_batch_id ?? null, expires_at: values.expires_at ?? null },
      ip_address: req.headers.get('x-forwarded-for') ?? req.headers.get('x-real-ip') ?? undefined,
      user_agent: req.headers.get('user-agent') ?? undefined,
    })

    return NextResponse.json({ success: true, id: created.id }, { status: 201 })
  } catch (err) {
    console.error('[announcements POST]', err)
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Internal server error' }, { status: 500 })
  }
}
