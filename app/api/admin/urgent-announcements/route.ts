// app/api/admin/urgent-announcements/route.ts
// GET  — list all urgent announcements (admin view, all statuses).
// POST — create a new urgent announcement.

import { NextRequest, NextResponse } from 'next/server'
import { createClient }              from '@supabase/supabase-js'
import { requireAdmin, requirePermission } from '@/lib/requireAdmin'
import { appendAuditLog }           from '@/lib/auditLog'
import type {
  UrgentAnnouncementInsert,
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

// ─── GET ──────────────────────────────────────────────────────────────────────────────
export async function GET() {
  const { admin, error } = await requireAdmin()
  if (error || !admin) {
    return NextResponse.json({ error: error ?? 'Unauthorized' }, { status: 401 })
  }

  if (!admin.tenant_id) {
    return NextResponse.json({ error: 'This account is not assigned to an institute.' }, { status: 400 })
  }

  const { data, error: fetchErr } = await svc
    .from('urgent_announcements')
    .select('*')
    .eq('tenant_id', admin.tenant_id)
    .order('created_at', { ascending: false })

  if (fetchErr) {
    console.error('[admin/urgent-announcements] GET error:', fetchErr.message)
    return NextResponse.json({ error: 'Failed to fetch announcements.' }, { status: 500 })
  }

  return NextResponse.json({ announcements: data ?? [] })
}

// ─── POST ────────────────────────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  const { admin, error: authError, status: authStatus } = await requirePermission('can_manage_announcements', req)
  if (!admin) return NextResponse.json({ error: authError }, { status: authStatus })

  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
  }

  const { title, body: msgBody, severity, target, is_active, is_dismissible, expires_at } = body

  if (!title?.trim()) {
    return NextResponse.json({ error: 'title is required.' }, { status: 400 })
  }
  if (!msgBody?.trim()) {
    return NextResponse.json({ error: 'body is required.' }, { status: 400 })
  }
  if (severity && !VALID_SEVERITIES.includes(severity)) {
    return NextResponse.json({ error: `severity must be one of: ${VALID_SEVERITIES.join(', ')}` }, { status: 400 })
  }
  if (target && !VALID_TARGETS.includes(target)) {
    return NextResponse.json({ error: `target must be one of: ${VALID_TARGETS.join(', ')}` }, { status: 400 })
  }

  if (!admin.tenant_id) {
    return NextResponse.json({ error: 'This account is not assigned to an institute.' }, { status: 400 })
  }

  const payload: UrgentAnnouncementInsert & { created_by: string; tenant_id: string } = {
    title:          title.trim(),
    body:           msgBody.trim(),
    severity:       severity       ?? 'info',
    target:         target         ?? 'all',
    is_active:      is_active      ?? true,
    is_dismissible: is_dismissible ?? true,
    expires_at:     expires_at     ?? null,
    created_by:     admin.id,
    tenant_id:      admin.tenant_id,
  }

  const { data: created, error: insertErr } = await svc
    .from('urgent_announcements')
    .insert(payload)
    .select('*')
    .single()

  if (insertErr || !created) {
    console.error('[admin/urgent-announcements] POST error:', insertErr?.message)
    return NextResponse.json({ error: 'Failed to create announcement.' }, { status: 500 })
  }

  await appendAuditLog({
    tenant_id:      admin.tenant_id,
    actor_admin_id: admin.id,
    actor_type:     admin.role === 'superadmin' ? 'superadmin' : 'admin',
    action_type:    'banner_published',
    target_type:    'urgent_announcement',
    target_id:      created.id,
    target_label:   created.title,
    metadata:       { severity: created.severity, target: created.target },
  })

  return NextResponse.json({ announcement: created }, { status: 201 })
}
