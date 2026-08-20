// app/api/admin/announcements/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { appendAuditLog } from '@/lib/auditLog'

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { data: adminRow } = await supabase
      .from('admins')
      .select('id, tenant_id')
      .eq('auth_user_id', user.id)
      .maybeSingle()
    if (!adminRow)
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    const service = createServiceClient()
    const { data, error } = await service
      .from('announcements')
      .select('*')
      .eq('tenant_id', adminRow.tenant_id)
      .order('created_at', { ascending: false })

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ announcements: data })
  } catch (err) {
    console.error('[announcements GET]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { data: adminRow } = await supabase
      .from('admins')
      .select('id, tenant_id')
      .eq('auth_user_id', user.id)
      .maybeSingle()
    if (!adminRow)
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    const body = await req.json()
    const { title, content, type, expires_at, target_audience } = body

    if (!title?.trim())
      return NextResponse.json({ error: 'Title is required' }, { status: 400 })

    const service = createServiceClient()
    const { data: newAnn, error } = await service
      .from('announcements')
      .insert({
        title:           title.trim(),
        content:         content?.trim() || null,
        type:            type || 'info',
        expires_at:      expires_at || null,
        target_audience: target_audience || 'all',
        created_by:      adminRow.id,
        tenant_id:       adminRow.tenant_id,
      })
      .select('id')
      .single()

    if (error)
      return NextResponse.json({ error: error.message }, { status: 500 })

    // ── Audit log ───────────────────────────────────────────
    void appendAuditLog({
      tenant_id:      adminRow.tenant_id,
      actor_admin_id: adminRow.id,
      action_type:    'announcement_created',
      target_type:    'announcement',
      target_id:      newAnn?.id ?? undefined,
      target_label:   title.trim(),
      metadata: { type: type || 'info', target_audience: target_audience || 'all', expires_at: expires_at || null },
      ip_address: req.headers.get('x-forwarded-for') ?? req.headers.get('x-real-ip') ?? undefined,
      user_agent: req.headers.get('user-agent') ?? undefined,
    })

    return NextResponse.json({ success: true, id: newAnn?.id }, { status: 201 })
  } catch (err) {
    console.error('[announcements POST]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { data: adminRow } = await supabase
      .from('admins')
      .select('id, tenant_id')
      .eq('auth_user_id', user.id)
      .maybeSingle()
    if (!adminRow)
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    const { id } = await req.json()
    if (!id)
      return NextResponse.json({ error: 'Announcement id is required' }, { status: 400 })

    const service = createServiceClient()

    // Fetch for audit label before deleting — scoped to tenant
    const { data: annRow } = await service
      .from('announcements')
      .select('title')
      .eq('id', id)
      .eq('tenant_id', adminRow.tenant_id)
      .single()

    if (!annRow)
      return NextResponse.json({ error: 'Announcement not found' }, { status: 404 })

    const { error } = await service
      .from('announcements')
      .delete()
      .eq('id', id)
      .eq('tenant_id', adminRow.tenant_id)

    if (error)
      return NextResponse.json({ error: error.message }, { status: 500 })

    // ── Audit log ───────────────────────────────────────────
    void appendAuditLog({
      tenant_id:      adminRow.tenant_id,
      actor_admin_id: adminRow.id,
      action_type:    'announcement_deleted',
      target_type:    'announcement',
      target_id:      id,
      target_label:   annRow?.title ?? id,
      metadata:       {},
      ip_address: req.headers.get('x-forwarded-for') ?? req.headers.get('x-real-ip') ?? undefined,
      user_agent: req.headers.get('user-agent') ?? undefined,
    })

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[announcements DELETE]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
