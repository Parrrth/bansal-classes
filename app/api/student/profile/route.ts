import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET() {
  try {
    const supabase = await createClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { data: student, error } = await supabase
      .from('students')
      .select(`
        id, name, email, phone,
        student_code, login_email,
        batch_id, profile_image_url, address,
        account_status, class_level, stream,
        dob, gender, admission_date, created_at,
        batches ( name )
      `)
      .eq('auth_user_id', user.id)
      .maybeSingle()

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    if (!student) return NextResponse.json({ error: 'Student not found' }, { status: 404 })

    return NextResponse.json({
      ...student,
      batch_name: (student as any).batches?.name ?? null,
    })
  } catch (err) {
    console.error('[student/profile GET]', err)
    return NextResponse.json({ error: 'Unexpected server error.' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const supabase = await createClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const body = await req.json()

    // Only allow safe student-editable fields
    const allowed: Record<string, unknown> = {}
    if (typeof body.phone   === 'string') allowed.phone   = body.phone.trim()
    if (typeof body.email   === 'string') allowed.email   = body.email.trim()
    if (typeof body.address === 'string') allowed.address = body.address.trim()

    if (Object.keys(allowed).length === 0) {
      return NextResponse.json({ error: 'No updatable fields provided.' }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('students')
      .update(allowed)
      .eq('auth_user_id', user.id)
      .select('id, name, email, phone, address')
      .maybeSingle()

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    return NextResponse.json({ success: true, student: data })
  } catch (err) {
    console.error('[student/profile PATCH]', err)
    return NextResponse.json({ error: 'Unexpected server error.' }, { status: 500 })
  }
}
