// app/api/students/[id]/route.ts
// Next.js 15: params is a Promise — must be awaited before use.

import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'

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

  // ── Auth + admin check ──────────────────────────────────────
  const supabase = await createClient()
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError) {
    console.error('auth.getUser error:', userError)
    return NextResponse.json(
      { error: 'Failed to verify user' },
      { status: 500 },
    )
  }

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { data: adminRow, error: adminError } = await supabase
    .from('admins')
    .select('id')
    .eq('auth_user_id', user.id)
    .maybeSingle()

  if (adminError) {
    console.error('admins lookup error:', adminError)
    return NextResponse.json(
      { error: 'Failed to verify admin' },
      { status: 500 },
    )
  }

  if (!adminRow) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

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

  if (updateError) {
    console.error('students update error:', updateError)
    return NextResponse.json(
      { error: updateError.message },
      { status: 500 },
    )
  }

  return NextResponse.json({ ok: true })
}