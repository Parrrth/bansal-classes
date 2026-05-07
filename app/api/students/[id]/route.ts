// app/api/students/[id]/route.ts
// Next.js 15+: params is a Promise — must be awaited before use

import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // ── Auth check ───────────────────────────────────────
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: adminRow } = await supabase
    .from('admins')
    .select('id')
    .eq('auth_user_id', user.id)
    .maybeSingle()
  if (!adminRow) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  // ── Await params (required in Next.js 15+) ────────────────
  const { id } = await params
  if (!id) return NextResponse.json({ error: 'Student ID required' }, { status: 400 })

  const body = await req.json()

  // Whitelist only columns that exist in the students table
  const allowed = [
    'name', 'student_code', 'class_level', 'stream', 'batch_id',
    'school_name', 'parent_phone_whatsapp', 'login_email',
    'is_login_enabled', 'must_change_password', 'account_status', 'is_active',
  ]
  const update: Record<string, unknown> = {}
  for (const key of allowed) {
    if (key in body) update[key] = body[key]
  }

  if (Object.keys(update).length === 0)
    return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 })

  const service = createServiceClient()
  const { error } = await service.from('students').update(update).eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
