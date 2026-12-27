import { NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { studentBlocked } from '@/lib/tenantAccess'

export async function GET() {
  try {
    const supabase = await createClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { data: student } = await supabase
      .from('students')
      .select('id, batch_id, tenant_id')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    if (!student) return NextResponse.json({ error: 'Student not found' }, { status: 404 })
    const blocked = await studentBlocked(createServiceClient(), student.tenant_id, 'exams')
    if (blocked) return NextResponse.json({ error: blocked.error }, { status: blocked.status })

    const today = new Date().toISOString().split('T')[0]
    const twoWeeks = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]

    const { data: exams, error } = await supabase
      .from('exams')
      .select('id, name, date, type')
      .eq('batch_id', student.batch_id)
      .eq('tenant_id', student.tenant_id)
      .gte('date', today)
      .lte('date', twoWeeks)
      .order('date', { ascending: true })
      .limit(5)

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    return NextResponse.json(exams ?? [])
  } catch (err) {
    console.error('[upcoming-exams]', err)
    return NextResponse.json({ error: 'Unexpected server error.' }, { status: 500 })
  }
}
