// app/api/admin/announcements/[id]/route.ts
// PATCH — edit a notice. DELETE — remove a notice (and its read receipts).
import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { requirePermission } from '@/lib/requireAdmin'
import { getAdminTenantId } from '@/lib/tenantHelper'
import { appendAuditLog } from '@/lib/auditLog'
import { parseAnnouncement, batchBelongsToTenant } from '@/lib/announcements'

type RouteCtx = { params: Promise<{ id: string }> }

export async function PATCH(req: NextRequest, { params }: RouteCtx) {
  const { admin, error: authError, status: authStatus } = await requirePermission('can_manage_announcements', req)
  if (!admin) return NextResponse.json({ error: authError }, { status: authStatus })

  try {
    const { id } = await params
    const { values, error: invalid } = parseAnnouncement(await req.json().catch(() => null))
    if (invalid || !values) return NextResponse.json({ error: invalid }, { status: 400 })
    if (Object.keys(values).length === 0)
      return NextResponse.json({ error: 'No valid fields to update.' }, { status: 400 })

    const tenantId = await getAdminTenantId(admin)
    const service = createServiceClient()

    if (values.target_batch_id && !(await batchBelongsToTenant(service, values.target_batch_id, tenantId)))
      return NextResponse.json({ error: 'Batch not found.' }, { status: 400 })

    const { data, error } = await service
      .from('announcements')
      .update({ ...values, updated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('tenant_id', tenantId)
      .select('id')
      .maybeSingle()

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    if (!data) return NextResponse.json({ error: 'Announcement not found' }, { status: 404 })
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[announcements PATCH]', err)
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest, { params }: RouteCtx) {
  const { admin, error: authError, status: authStatus } = await requirePermission('can_manage_announcements', req)
  if (!admin) return NextResponse.json({ error: authError }, { status: authStatus })

  try {
    const { id } = await params
    const tenantId = await getAdminTenantId(admin)
    const service = createServiceClient()

    const { data: existing } = await service
      .from('announcements')
      .select('title')
      .eq('id', id)
      .eq('tenant_id', tenantId)
      .maybeSingle()
    if (!existing) return NextResponse.json({ error: 'Announcement not found' }, { status: 404 })

    // announcement_reads references announcements without ON DELETE CASCADE.
    const { error: readsErr } = await service
      .from('announcement_reads').delete().eq('announcement_id', id)
    if (readsErr) return NextResponse.json({ error: readsErr.message }, { status: 500 })

    const { error } = await service
      .from('announcements').delete().eq('id', id).eq('tenant_id', tenantId)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    await appendAuditLog({
      tenant_id:      tenantId,
      actor_admin_id: admin.id,
      action_type:    'announcement_deleted',
      target_type:    'announcement',
      target_id:      id,
      target_label:   existing.title,
      metadata:       {},
      ip_address: req.headers.get('x-forwarded-for') ?? req.headers.get('x-real-ip') ?? undefined,
      user_agent: req.headers.get('user-agent') ?? undefined,
    })
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[announcements DELETE]', err)
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Internal server error' }, { status: 500 })
  }
}
