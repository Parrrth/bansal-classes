import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs'

export async function GET() {
  const supabase = createRouteHandlerClient({ cookies })
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: student } = await supabase
    .from('students')
    .select('batch_id')
    .eq('auth_user_id', user.id)
    .single()

  if (!student?.batch_id) return NextResponse.json([])

  const today      = new Date().toISOString().split('T')[0]
  const fortnight  = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]

  const { data } = await supabase
    .from('exams')
    .select('id, name, date, type')
    .eq('batch_id', student.batch_id)
    .gte('date', today)
    .lte('date', fortnight)
    .order('date')

  return NextResponse.json(data ?? [])
}
