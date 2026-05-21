// app/api/admin/fees/concessions/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const sb = () => createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false } }
)

// GET — list concessions OR students for the form dropdown
export async function GET(req: NextRequest) {
  const resource = req.nextUrl.searchParams.get('resource')
  const supabase = sb()

  if (resource === 'students') {
    const { data, error } = await supabase
      .from('students')
      .select('id, name, student_code, batches(name)')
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
  const body = await req.json()
  const { student_id, label, concession_type, amount, percentage, applies_to, notes, is_active } = body

  if (!student_id || !label || !concession_type) {
    return NextResponse.json({ error: 'student_id, label, and concession_type are required.' }, { status: 400 })
  }

  const supabase = sb()

  // Resolve tenant_id from the student's admin session — use service role so we can read students
  const { data: student } = await supabase
    .from('students')
    .select('tenant_id')
    .eq('id', student_id)
    .maybeSingle()

  const tenant_id = student?.tenant_id ?? null

  const { data, error } = await supabase
    .from('fee_concessions')
    .insert({
      tenant_id,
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
