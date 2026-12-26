// app/api/admin/fees/concessions/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { requireAdmin, requirePermission } from '@/lib/requireAdmin'

const sb = () => createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false } }
)

// GET — list concessions OR students for the form dropdown
export async function GET(req: NextRequest) {
  const { admin, error: authError } = await requireAdmin(req)
  if (!admin) return NextResponse.json({ error: authError }, { status: authError === 'Unauthorized' ? 401 : 403 })
  if (!admin.tenant_id)
    return NextResponse.json({ error: 'This account is not assigned to an institute.' }, { status: 400 })

  const resource = req.nextUrl.searchParams.get('resource')
  const supabase = sb()

  if (resource === 'students') {
    const { data, error } = await supabase
      .from('students')
      .select('id, name, student_code, batches(name)')
      .eq('tenant_id', admin.tenant_id)
      .eq('is_active', true)
      .order('name')
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    const students = (data ?? []).map((s: any) => ({
      id:           s.id,
      name:         s.name,
      student_code: s.student_code ?? null,
      batch_name:   s.batches?.name ?? null,
    }))
    return NextResponse.json({ students })
  }

  // Default: list all fee_concessions with student info joined
  const { data, error } = await supabase
    .from('fee_concessions')
    .select(`
      id, student_id, label, concession_type, amount, percentage,
      applies_to, is_active, notes, created_at,
      students(name, student_code, batches(name))
    `)
    .eq('tenant_id', admin.tenant_id)
    .order('created_at', { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const rows = (data ?? []).map((c: any) => ({
    id:               c.id,
    student_id:       c.student_id,
    student_name:     c.students?.name ?? '—',
    student_code:     c.students?.student_code ?? null,
    batch_name:       c.students?.batches?.name ?? null,
    label:            c.label,
    concession_type:  c.concession_type,
    amount:           c.amount,
    percentage:       c.percentage,
    applies_to:       c.applies_to,
    is_active:        c.is_active,
    notes:            c.notes,
    created_at:       c.created_at,
  }))

  return NextResponse.json({ data: rows })
}

// POST — create a new concession
export async function POST(req: NextRequest) {
  const { admin, error: authError, status: authStatus } = await requirePermission('can_manage_fees', req)
  if (!admin) return NextResponse.json({ error: authError }, { status: authStatus })
  if (!admin.tenant_id)
    return NextResponse.json({ error: 'This account is not assigned to an institute.' }, { status: 400 })

  const body = await req.json()
  const { student_id, label, concession_type, amount, percentage, applies_to, notes, is_active } = body

  if (!student_id || !label || !concession_type) {
    return NextResponse.json({ error: 'student_id, label, and concession_type are required.' }, { status: 400 })
  }

  const supabase = sb()

  // The student must belong to the admin's institute
  const { data: student } = await supabase
    .from('students')
    .select('id')
    .eq('id', student_id)
    .eq('tenant_id', admin.tenant_id)
    .maybeSingle()
  if (!student) return NextResponse.json({ error: 'Student not found.' }, { status: 404 })

  const { data, error } = await supabase
    .from('fee_concessions')
    .insert({
      tenant_id:  admin.tenant_id,
      created_by: admin.id,
      student_id,
      label,
      concession_type,
      amount:     concession_type === 'fixed'      ? amount      : null,
      percentage: concession_type === 'percentage' ? percentage  : null,
      applies_to: applies_to ?? 'all',
      notes:      notes ?? null,
      is_active:  is_active ?? true,
    })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data }, { status: 201 })
}
