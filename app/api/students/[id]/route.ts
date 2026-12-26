// app/api/students/[id]/route.ts
// Next.js 15: params is a Promise — must be awaited before use.

import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { requirePermission } from '@/lib/requireAdmin'

type RouteParams = {
  params: Promise<{ id: string }>
}

// PATCH /api/students/:id
// Admin‑only: update selected student fields.
export async function PATCH(req: NextRequest, { params }: RouteParams) {
  // ── Resolve dynamic route param ─────────────────────────────
  const { id } = await params
  if (!id) {
    return NextResponse.json(
      { error: 'Student ID required' },
      { status: 400 },
    )
  }

  const { admin, error: authError, status: authStatus } = await requirePermission('can_manage_students')
  if (!admin) return NextResponse.json({ error: authError }, { status: authStatus })

  // ── Parse and whitelist body ────────────────────────────────
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON body' },
      { status: 400 },
    )
  }

  if (typeof body !== 'object' || body === null) {
    return NextResponse.json(
      { error: 'Body must be an object' },
      { status: 400 },
    )
  }

  // Only allow columns that actually exist on students
  const allowedKeys = [
    'name',
    'student_code',
    'class_level',
    'stream',
    'batch_id',
    'school_name',
    'parent_phone_whatsapp',
    'login_email',
    'is_login_enabled',
    'must_change_password',
    'account_status',
    'is_active',
  ] as const

  const update: Record<string, unknown> = {}

  for (const key of allowedKeys) {
    if (Object.prototype.hasOwnProperty.call(body, key)) {
      // @ts-expect-error indexing checked via hasOwnProperty
      update[key] = body[key]
    }
  }

  if (Object.keys(update).length === 0) {
    return NextResponse.json(
      { error: 'No valid fields to update' },
      { status: 400 },
    )
  }

  // ── Service‑role client (bypasses RLS, admin‑only) ──────────
  const service = createServiceClient()

  const { error: updateError } = await service
    .from('students')
    .update(update)
    .eq('id', id)
    .eq('tenant_id', admin.tenant_id)

  if (updateError) {
    console.error('students update error:', updateError)
    return NextResponse.json(
      { error: updateError.message },
      { status: 500 },
    )
  }

  return NextResponse.json({ ok: true })
}