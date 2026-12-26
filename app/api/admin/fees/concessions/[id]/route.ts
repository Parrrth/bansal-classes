// app/api/admin/fees/concessions/[id]/route.ts
// FIX: added authentication + tenant_id scoping (previously used a service
//      client with no auth check and no tenant filter — any caller could
//      modify/delete concessions belonging to any tenant).
import { NextRequest, NextResponse } from 'next/server'
import { requirePermission } from '@/lib/requireAdmin'
import { createClient as createServiceClient } from '@supabase/supabase-js'

const service = () => createServiceClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false } }
)

// PATCH — update an existing concession
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { admin, error: authError, status: authStatus } = await requirePermission('can_manage_fees')
  if (!admin) return NextResponse.json({ error: authError }, { status: authStatus })

  const { id } = await params
  const body = await req.json()
  const { label, concession_type, amount, percentage, applies_to, notes, is_active } = body

  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() }
  if (label            !== undefined) updates.label            = label
  if (concession_type  !== undefined) {
    updates.concession_type = concession_type
    updates.amount          = concession_type === 'fixed'      ? amount      : null
    updates.percentage      = concession_type === 'percentage' ? percentage  : null
  }
  if (applies_to !== undefined) updates.applies_to = applies_to
  if (notes      !== undefined) updates.notes      = notes
  if (is_active  !== undefined) updates.is_active  = is_active

  const { data, error } = await service()
    .from('fee_concessions')
    .update(updates)
    .eq('id', id)
    .eq('tenant_id', admin.tenant_id)
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data })
}

// DELETE — remove a concession
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { admin, error: authError, status: authStatus } = await requirePermission('can_manage_fees')
  if (!admin) return NextResponse.json({ error: authError }, { status: authStatus })

  const { id } = await params
  const { error } = await service()
    .from('fee_concessions')
    .delete()
    .eq('id', id)
    .eq('tenant_id', admin.tenant_id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}
