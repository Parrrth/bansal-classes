// app/api/admin/urgent-announcements/[id]/route.ts
// PATCH  — update an urgent announcement (any field).
// DELETE — permanently delete an urgent announcement.

import { NextRequest, NextResponse }  from 'next/server'
import { createClient }               from '@supabase/supabase-js'
import { requirePermission } from '@/lib/requireAdmin'
import { appendAuditLog }            from '@/lib/auditLog'
import type {
  UrgentAnnouncementPatch,
  AnnouncementSeverity,
  AnnouncementTarget,
} from '@/types/urgent-announcements'

const svc = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
)

const VALID_SEVERITIES: AnnouncementSeverity[] = ['info', 'warning', 'critical']
const VALID_TARGETS:    AnnouncementTarget[]   = ['all', 'public', 'students']
const PATCHABLE = new Set([
  'title', 'body', 'severity', 'target',
  'is_active', 'is_dismissible', 'expires_at',
])

type RouteCtx = { params: Promise<{ id: string }> }

// ─── PATCH ───────────────────────────────────────────────────────────────────────────
export async function PATCH(req: NextRequest, ctx: RouteCtx) {
  const { admin, error: authError, status: authStatus } = await requirePermission('can_manage_announcements', req)
  if (!admin) return NextResponse.json({ error: authError }, { status: authStatus })

  const { id } = await ctx.params
  if (!id) return NextResponse.json({ error: 'Missing id.' }, { status: 400 })

  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
  }

  // Validate enum values if provided
  if (body.severity && !VALID_SEVERITIES.includes(body.severity)) {
    return NextResponse.json({ error: `severity must be one of: ${VALID_SEVERITIES.join(', ')}` }, { status: 400 })
  }
  if (body.target && !VALID_TARGETS.includes(body.target)) {
    return NextResponse.json({ error: `target must be one of: ${VALID_TARGETS.join(', ')}` }, { status: 400 })
  }

  // Filter to patchable keys only
  const updates: UrgentAnnouncementPatch = {}
  for (const [key, value] of Object.entries(body)) {
    if (PATCHABLE.has(key)) {
      (updates as Record<string, unknown>)[key] = value
    }
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: 'No valid fields to update.' }, { status: 400 })
  }

  const { data: updated, error: patchErr } = await svc
    .from('urgent_announcements')
    .update(updates)
    .eq('id', id)
    .eq('tenant_id', admin.tenant_id ?? '')
    .select('*')
    .single()

  if (patchErr || !updated) {
    console.error('[admin/urgent-announcements/[id]] PATCH error:', patchErr?.message)
    return NextResponse.json({ error: 'Failed to update announcement.' }, { status: 500 })
  }

  // Log deactivations as banner_removed, edits as banner_published
  const actionType = updates.is_active === false ? 'banner_removed' : 'banner_published'
  await appendAuditLog({
    tenant_id:      admin.tenant_id,
    actor_admin_id: admin.id,
    actor_type:     admin.role === 'superadmin' ? 'superadmin' : 'admin',
    action_type:    actionType,
    target_type:    'urgent_announcement',
    target_id:      id,
    target_label:   updated.title,
    metadata:       { fields_updated: Object.keys(updates) },
  })

  return NextResponse.json({ announcement: updated })
}

// ─── DELETE ──────────────────────────────────────────────────────────────────────────
export async function DELETE(req: NextRequest, ctx: RouteCtx) {
  const { admin, error: authError, status: authStatus } = await requirePermission('can_manage_announcements', req)
  if (!admin) return NextResponse.json({ error: authError }, { status: authStatus })

  const { id } = await ctx.params
  if (!id) return NextResponse.json({ error: 'Missing id.' }, { status: 400 })

  // Fetch title before deleting for audit log — scoped to tenant
  const { data: existing } = await svc
    .from('urgent_announcements')
    .select('title')
    .eq('id', id)
    .eq('tenant_id', admin.tenant_id ?? '')
    .maybeSingle()

  if (!existing)
    return NextResponse.json({ error: 'Announcement not found' }, { status: 404 })

  const { error: delErr } = await svc
    .from('urgent_announcements')
    .delete()
    .eq('id', id)
    .eq('tenant_id', admin.tenant_id ?? '')

  if (delErr) {
    console.error('[admin/urgent-announcements/[id]] DELETE error:', delErr.message)
    return NextResponse.json({ error: 'Failed to delete announcement.' }, { status: 500 })
  }

  await appendAuditLog({
    tenant_id:      admin.tenant_id,
    actor_admin_id: admin.id,
    actor_type:     admin.role === 'superadmin' ? 'superadmin' : 'admin',
    action_type:    'banner_removed',
    target_type:    'urgent_announcement',
    target_id:      id,
    target_label:   existing?.title ?? 'Unknown',
    metadata:       { action: 'deleted' },
  })

  return NextResponse.json({ success: true })
}
