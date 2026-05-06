// app/api/students/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/requireAdmin'
import { createClient } from '@supabase/supabase-js'

const service = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { error: adminError } = await requireAdmin(req)
  if (adminError) return NextResponse.json({ error: adminError }, { status: 403 })

  const id = params.id
  if (!id) return NextResponse.json({ error: 'Student ID required' }, { status: 400 })

  const body = await req.json()

  // Whitelist only columns that exist in your students table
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

  const { error } = await service.from('students').update(update).eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}